// API du jeu : comptes, sauvegarde du profil, amis, fiches, classement, recrutements.
import cookie from '@fastify/cookie';
import Fastify, { type FastifyReply, type FastifyRequest } from 'fastify';
import { hashPassword, newToken, tokenHash, verifyPassword } from './auth.js';
import type { Db } from './db.js';

export interface AppOptions {
  /** Cookie réservé au HTTPS (true en production). */
  secureCookie?: boolean;
  /** Horloge (tests). */
  now?: () => Date;
  logger?: boolean;
}

/** Or crédité à un ami à chaque sortie où on emmène son champion. */
export const RECRUIT_GOLD = 5;
/** Amis au plus par sortie. */
export const MAX_FRIENDS = 2;
const SESSION_DAYS = 30;
const PSEUDO = /^[\p{L}\p{N}_-]{3,16}$/u;
const HISTORY_DAYS = 120;

declare module 'fastify' {
  interface FastifyRequest { userId: number }
}

type UserRow = { id: number; pseudo: string; pass_hash: string };

export function buildApp(db: Db, opt: AppOptions = {}) {
  const now = opt.now ?? (() => new Date());
  const app = Fastify({ logger: opt.logger ?? false, bodyLimit: 1024 * 1024, trustProxy: true });
  app.register(cookie);

  // ── limite des tentatives de connexion (en mémoire, par IP) ──
  const attempts = new Map<string, { n: number; until: number }>();
  const limited = (ip: string) => {
    const a = attempts.get(ip);
    return !!a && a.until > Date.now() && a.n >= 10;
  };
  const failed = (ip: string) => {
    const a = attempts.get(ip);
    if (!a || a.until <= Date.now()) attempts.set(ip, { n: 1, until: Date.now() + 10 * 60_000 });
    else a.n++;
  };

  async function openSession(reply: FastifyReply, userId: number) {
    const token = newToken();
    const expires = new Date(now().getTime() + SESSION_DAYS * 86_400_000);
    await db.query('DELETE FROM sessions WHERE expires_at < $1', [now()]);
    await db.query('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, $3)', [tokenHash(token), userId, expires]);
    reply.setCookie('sid', token, { httpOnly: true, sameSite: 'strict', secure: opt.secureCookie ?? true, path: '/', expires });
  }

  async function auth(req: FastifyRequest, reply: FastifyReply) {
    const token = req.cookies.sid;
    if (token) {
      const { rows } = await db.query<{ user_id: number }>('SELECT user_id FROM sessions WHERE token_hash = $1 AND expires_at > $2', [tokenHash(token), now()]);
      if (rows[0]) { req.userId = rows[0].user_id; return; }
    }
    return reply.code(401).send({ error: 'Non connecté' });
  }

  /** Lien d'amitié entre deux joueurs (ordre a < b en base). */
  async function link(x: number, y: number) {
    const [a, b] = x < y ? [x, y] : [y, x];
    const { rows } = await db.query<{ requester: number; accepted: boolean }>('SELECT requester, accepted FROM friendships WHERE a = $1 AND b = $2', [a, b]);
    return { a, b, row: rows[0] };
  }
  const friendIds = async (me: number) => (await db.query<{ id: number }>(
    'SELECT CASE WHEN a = $1 THEN b ELSE a END AS id FROM friendships WHERE (a = $1 OR b = $1) AND accepted', [me])).rows.map(r => r.id);

  const credentials = {
    type: 'object', required: ['pseudo', 'password'], additionalProperties: false,
    properties: { pseudo: { type: 'string', maxLength: 16 }, password: { type: 'string', minLength: 8, maxLength: 128 } },
  } as const;

  app.get('/api/health', async () => ({ ok: true }));

  // ── comptes ──
  app.post<{ Body: { pseudo: string; password: string } }>('/api/register', { schema: { body: credentials } }, async (req, reply) => {
    const pseudo = req.body.pseudo.trim();
    if (!PSEUDO.test(pseudo)) return reply.code(400).send({ error: 'Pseudo : 3 à 16 lettres, chiffres, _ ou -' });
    const hash = await hashPassword(req.body.password);
    const { rows } = await db.query<{ id: number }>(
      'INSERT INTO users (pseudo, pseudo_lc, pass_hash) VALUES ($1, $2, $3) ON CONFLICT (pseudo_lc) DO NOTHING RETURNING id', [pseudo, pseudo.toLowerCase(), hash]);
    if (!rows[0]) return reply.code(409).send({ error: 'Pseudo déjà pris' });
    await openSession(reply, rows[0].id);
    return { id: rows[0].id, pseudo };
  });

  app.post<{ Body: { pseudo: string; password: string } }>('/api/login', { schema: { body: credentials } }, async (req, reply) => {
    if (limited(req.ip)) return reply.code(429).send({ error: 'Trop de tentatives, réessayez dans 10 minutes' });
    const { rows } = await db.query<UserRow>('SELECT id, pseudo, pass_hash FROM users WHERE pseudo_lc = $1', [req.body.pseudo.trim().toLowerCase()]);
    const u = rows[0];
    if (!u || !(await verifyPassword(req.body.password, u.pass_hash))) {
      failed(req.ip);
      return reply.code(401).send({ error: 'Pseudo ou mot de passe incorrect' });
    }
    attempts.delete(req.ip);
    await openSession(reply, u.id);
    return { id: u.id, pseudo: u.pseudo };
  });

  app.post('/api/logout', async (req, reply) => {
    if (req.cookies.sid) await db.query('DELETE FROM sessions WHERE token_hash = $1', [tokenHash(req.cookies.sid)]);
    reply.clearCookie('sid', { path: '/' });
    return { ok: true };
  });

  // ── profil sauvegardé et champion publié ──
  app.get('/api/me', { preHandler: auth }, async req => {
    const { rows } = await db.query<{ id: number; pseudo: string; profile: unknown; saved_at: string; pending_gold: number }>(
      'SELECT id, pseudo, profile, saved_at, pending_gold FROM users WHERE id = $1', [req.userId]);
    const u = rows[0];
    return { id: u.id, pseudo: u.pseudo, profile: u.profile ?? null, savedAt: Number(u.saved_at), pendingGold: u.pending_gold };
  });

  const saveSchema = {
    type: 'object', required: ['profile', 'savedAt', 'champion', 'stats'], additionalProperties: false,
    properties: {
      profile: { type: 'object' },
      savedAt: { type: 'integer', minimum: 0 },
      champion: {
        type: ['object', 'null'], required: ['cls', 'talents', 'items'],
        properties: { cls: { type: 'string', maxLength: 20 }, talents: { type: 'array', maxItems: 10, items: { type: 'string' } }, items: { type: 'array', maxItems: 12, items: { type: 'object' } } },
      },
      stats: {
        type: 'object', required: ['ilvl', 'bestKey', 'raid'], additionalProperties: false,
        properties: { ilvl: { type: 'integer', minimum: 0, maximum: 999 }, bestKey: { type: 'integer', minimum: 0, maximum: 99 }, raid: { type: 'integer', minimum: 0, maximum: 99 } },
      },
    },
  } as const;

  app.put<{ Body: { profile: object; savedAt: number; champion: object | null; stats: { ilvl: number; bestKey: number; raid: number } } }>(
    '/api/me', { preHandler: auth, schema: { body: saveSchema } }, async (req, reply) => {
      const b = req.body;
      // une sauvegarde plus récente existe (autre PC) : on ne l'écrase pas
      const { rows } = await db.query<{ id: number }>(
        `UPDATE users SET profile = $2, saved_at = $3, champion = $4, stats = $5 WHERE id = $1 AND saved_at <= $3 RETURNING id`,
        [req.userId, b.profile, b.savedAt, b.champion, b.stats]);
      if (!rows[0]) return reply.code(409).send({ error: 'Une sauvegarde plus récente existe' });
      const day = now().toLocaleDateString('sv-SE'); // AAAA-MM-JJ, jour local (variable TZ)
      await db.query(
        `INSERT INTO history (user_id, day, ilvl, best_key, raid) VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (user_id, day) DO UPDATE SET ilvl = EXCLUDED.ilvl, best_key = EXCLUDED.best_key, raid = EXCLUDED.raid`,
        [req.userId, day, b.stats.ilvl, b.stats.bestKey, b.stats.raid]);
      return { ok: true };
    });

  /** Or gagné par les recrutements : versé une fois, puis remis à zéro. */
  app.post('/api/me/claim', { preHandler: auth }, async req => {
    const { rows } = await db.query<{ gold: number }>(
      `UPDATE users u SET pending_gold = 0 FROM (SELECT id, pending_gold FROM users WHERE id = $1 FOR UPDATE) old
       WHERE u.id = old.id RETURNING old.pending_gold AS gold`, [req.userId]);
    return { gold: rows[0]?.gold ?? 0 };
  });

  // ── amis ──
  app.get('/api/friends', { preHandler: auth }, async req => {
    const { rows } = await db.query<{ id: number; pseudo: string; accepted: boolean; requester: number; champion: { cls?: string } | null; stats: { ilvl?: number } | null }>(
      `SELECT u.id, u.pseudo, f.accepted, f.requester, u.champion, u.stats FROM friendships f
       JOIN users u ON u.id = CASE WHEN f.a = $1 THEN f.b ELSE f.a END
       WHERE f.a = $1 OR f.b = $1 ORDER BY lower(u.pseudo)`, [req.userId]);
    const brief = (r: (typeof rows)[number]) => ({ id: r.id, pseudo: r.pseudo });
    return {
      friends: rows.filter(r => r.accepted).map(r => ({ ...brief(r), cls: r.champion?.cls ?? null, ilvl: r.stats?.ilvl ?? null })),
      incoming: rows.filter(r => !r.accepted && r.requester !== req.userId).map(brief),
      outgoing: rows.filter(r => !r.accepted && r.requester === req.userId).map(brief),
    };
  });

  app.post<{ Body: { pseudo: string } }>('/api/friends', {
    preHandler: auth,
    schema: { body: { type: 'object', required: ['pseudo'], additionalProperties: false, properties: { pseudo: { type: 'string', maxLength: 16 } } } },
  }, async (req, reply) => {
    const { rows } = await db.query<{ id: number; pseudo: string }>('SELECT id, pseudo FROM users WHERE pseudo_lc = $1', [req.body.pseudo.trim().toLowerCase()]);
    const other = rows[0];
    if (!other) return reply.code(404).send({ error: 'Joueur introuvable' });
    if (other.id === req.userId) return reply.code(400).send({ error: 'C’est vous !' });
    const l = await link(req.userId, other.id);
    if (l.row?.accepted) return { status: 'amis', pseudo: other.pseudo };
    if (l.row && l.row.requester !== req.userId) {
      // il vous avait déjà invité : l'invitation croisée vaut acceptation
      await db.query('UPDATE friendships SET accepted = true WHERE a = $1 AND b = $2', [l.a, l.b]);
      return { status: 'amis', pseudo: other.pseudo };
    }
    if (!l.row) await db.query('INSERT INTO friendships (a, b, requester) VALUES ($1, $2, $3)', [l.a, l.b, req.userId]);
    return { status: 'envoyée', pseudo: other.pseudo };
  });

  app.post<{ Params: { id: string } }>('/api/friends/:id/accept', { preHandler: auth }, async (req, reply) => {
    const l = await link(req.userId, Number(req.params.id));
    if (!l.row || l.row.accepted || l.row.requester === req.userId) return reply.code(404).send({ error: 'Aucune invitation' });
    await db.query('UPDATE friendships SET accepted = true WHERE a = $1 AND b = $2', [l.a, l.b]);
    return { ok: true };
  });

  /** Refuser, annuler une invitation ou retirer un ami. */
  app.delete<{ Params: { id: string } }>('/api/friends/:id', { preHandler: auth }, async req => {
    const l = await link(req.userId, Number(req.params.id));
    await db.query('DELETE FROM friendships WHERE a = $1 AND b = $2', [l.a, l.b]);
    return { ok: true };
  });

  // ── fiches et classement (soi et ses amis seulement) ──
  app.get<{ Params: { id: string } }>('/api/players/:id', { preHandler: auth }, async (req, reply) => {
    const id = Number(req.params.id);
    if (id !== req.userId && !(await friendIds(req.userId)).includes(id)) return reply.code(404).send({ error: 'Fiche réservée aux amis' });
    const { rows } = await db.query<{ id: number; pseudo: string; champion: unknown; stats: unknown; recruited: number }>(
      'SELECT id, pseudo, champion, stats, recruited FROM users WHERE id = $1', [id]);
    // jour renvoyé en texte : indépendant du fuseau horaire de la machine
    const h = await db.query<{ day: string; ilvl: number; best_key: number; raid: number }>(
      `SELECT to_char(day, 'YYYY-MM-DD') AS day, ilvl, best_key, raid FROM history WHERE user_id = $1 ORDER BY history.day DESC LIMIT $2`, [id, HISTORY_DAYS]);
    const u = rows[0];
    return {
      id: u.id, pseudo: u.pseudo, champion: u.champion ?? null, stats: u.stats ?? null, recruited: u.recruited,
      history: h.rows.reverse().map(r => ({ day: r.day, ilvl: r.ilvl, bestKey: r.best_key, raid: r.raid })),
    };
  });

  app.get('/api/leaderboard', { preHandler: auth }, async req => {
    const ids = [req.userId, ...(await friendIds(req.userId))];
    const { rows } = await db.query<{ id: number; pseudo: string; champion: { cls?: string } | null; stats: { ilvl?: number; bestKey?: number; raid?: number } | null; recruited: number }>(
      'SELECT id, pseudo, champion, stats, recruited FROM users WHERE id = ANY($1::int[])', [ids]);
    return {
      rows: rows.map(r => ({
        id: r.id, pseudo: r.pseudo, cls: r.champion?.cls ?? null, ilvl: r.stats?.ilvl ?? 0,
        bestKey: r.stats?.bestKey ?? 0, raid: r.stats?.raid ?? 0, recruited: r.recruited,
      })).sort((a, b) => b.ilvl - a.ilvl || a.pseudo.localeCompare(b.pseudo)),
    };
  });

  // ── sorties avec des champions d'amis ──
  app.post<{ Body: { friends: number[] } }>('/api/outings', {
    preHandler: auth,
    schema: { body: { type: 'object', required: ['friends'], additionalProperties: false, properties: { friends: { type: 'array', maxItems: MAX_FRIENDS, items: { type: 'integer' } } } } },
  }, async req => {
    const mine = await friendIds(req.userId);
    const ok = [...new Set(req.body.friends)].filter(id => mine.includes(id));
    if (ok.length) await db.query('UPDATE users SET pending_gold = pending_gold + $2, recruited = recruited + 1 WHERE id = ANY($1::int[])', [ok, RECRUIT_GOLD]);
    return { credited: ok };
  });

  return app;
}
