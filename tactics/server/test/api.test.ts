import { PGlite } from '@electric-sql/pglite';
import { beforeEach, describe, expect, it } from 'vitest';
import { MAX_FRIENDS, RECRUIT_GOLD, buildApp } from '../src/app.js';
import { type Db, migrate } from '../src/db.js';

let day = '2027-01-10';
let app: ReturnType<typeof buildApp>;

beforeEach(async () => {
  const pg = new PGlite();
  const db: Db = { query: async (sql, params) => ({ rows: (await pg.query(sql, params)).rows as never[] }) };
  await migrate(db);
  await migrate(db); // idempotent
  day = '2027-01-10';
  app = buildApp(db, { secureCookie: false, now: () => new Date(`${day}T12:00:00Z`) });
});

/** Joueur connecté : renvoie un appel authentifié. */
async function player(pseudo: string, password = 'motdepasse') {
  const r = await app.inject({ method: 'POST', url: '/api/register', payload: { pseudo, password } });
  expect(r.statusCode).toBe(200);
  const sid = r.cookies.find(c => c.name === 'sid')!.value;
  const id = r.json().id as number;
  const call = (method: 'GET' | 'POST' | 'PUT' | 'DELETE', url: string, payload?: object) =>
    app.inject({ method, url, payload, cookies: { sid } });
  return { id, call };
}

const save = (ilvl: number, savedAt: number, cls = 'mage') => ({
  profile: { main: cls, gold: 10 }, savedAt,
  champion: { cls, talents: ['a', 'b'], items: [{ uid: 'x', ilvl }] }, stats: { ilvl, bestKey: 4, raid: 1 },
});

describe('comptes', () => {
  it('inscription, pseudo unique (casse ignorée), connexion, déconnexion', async () => {
    await player('Thibaut');
    const dup = await app.inject({ method: 'POST', url: '/api/register', payload: { pseudo: 'thibaut', password: 'autremotdepasse' } });
    expect(dup.statusCode).toBe(409);
    const bad = await app.inject({ method: 'POST', url: '/api/register', payload: { pseudo: 'a b', password: 'motdepasse' } });
    expect(bad.statusCode).toBe(400);
    const short = await app.inject({ method: 'POST', url: '/api/register', payload: { pseudo: 'Zoé', password: 'court' } });
    expect(short.statusCode).toBe(400);
    const wrong = await app.inject({ method: 'POST', url: '/api/login', payload: { pseudo: 'THIBAUT', password: 'mauvaismdp' } });
    expect(wrong.statusCode).toBe(401);
    const ok = await app.inject({ method: 'POST', url: '/api/login', payload: { pseudo: 'THIBAUT', password: 'motdepasse' } });
    expect(ok.statusCode).toBe(200);
    const sid = ok.cookies.find(c => c.name === 'sid')!;
    expect(sid.httpOnly).toBe(true);
    expect((await app.inject({ method: 'GET', url: '/api/me', cookies: { sid: sid.value } })).json().pseudo).toBe('Thibaut');
    await app.inject({ method: 'POST', url: '/api/logout', cookies: { sid: sid.value } });
    expect((await app.inject({ method: 'GET', url: '/api/me', cookies: { sid: sid.value } })).statusCode).toBe(401);
    expect((await app.inject({ method: 'GET', url: '/api/me' })).statusCode).toBe(401);
  });

  it('trop d’échecs de connexion : blocage temporaire', async () => {
    await player('Léa');
    for (let i = 0; i < 10; i++) await app.inject({ method: 'POST', url: '/api/login', payload: { pseudo: 'Léa', password: 'mauvaismdp' } });
    const r = await app.inject({ method: 'POST', url: '/api/login', payload: { pseudo: 'Léa', password: 'motdepasse' } });
    expect(r.statusCode).toBe(429);
  });
});

describe('sauvegarde du profil', () => {
  it('sauvegarde, relecture, refus d’écraser une sauvegarde plus récente', async () => {
    const me = await player('Thibaut');
    expect((await me.call('GET', '/api/me')).json().profile).toBeNull();
    expect((await me.call('PUT', '/api/me', save(110, 1000))).statusCode).toBe(200);
    const r = (await me.call('GET', '/api/me')).json();
    expect(r.profile).toEqual({ main: 'mage', gold: 10 });
    expect(r.savedAt).toBe(1000);
    expect((await me.call('PUT', '/api/me', save(105, 900))).statusCode).toBe(409);
    expect((await me.call('PUT', '/api/me', save(112, 1100))).statusCode).toBe(200);
    expect((await me.call('PUT', '/api/me', { ...save(1, 1200), stats: { ilvl: 5000, bestKey: 0, raid: 0 } })).statusCode).toBe(400);
  });
});

describe('amis, fiches et classement', () => {
  it('invitation, acceptation, refus, invitation croisée', async () => {
    const a = await player('Alice'), b = await player('Bob'), c = await player('Chloé');
    expect((await a.call('POST', '/api/friends', { pseudo: 'bob' })).json().status).toBe('envoyée');
    expect((await a.call('POST', '/api/friends', { pseudo: 'personne' })).statusCode).toBe(404);
    expect((await a.call('POST', '/api/friends', { pseudo: 'alice' })).statusCode).toBe(400);
    let fb = (await b.call('GET', '/api/friends')).json();
    expect(fb.incoming).toEqual([{ id: a.id, pseudo: 'Alice' }]);
    expect((await a.call('POST', `/api/friends/${b.id}/accept`)).statusCode).toBe(404); // on n'accepte pas sa propre invitation
    expect((await b.call('POST', `/api/friends/${a.id}/accept`)).statusCode).toBe(200);
    fb = (await b.call('GET', '/api/friends')).json();
    expect(fb.friends.map((f: { pseudo: string }) => f.pseudo)).toEqual(['Alice']);
    // Chloé invite Alice, Alice l'invite aussi : amies directement
    await c.call('POST', '/api/friends', { pseudo: 'Alice' });
    expect((await a.call('POST', '/api/friends', { pseudo: 'chloé' })).json().status).toBe('amis');
    // retrait
    await a.call('DELETE', `/api/friends/${c.id}`);
    expect((await c.call('GET', '/api/friends')).json().friends).toEqual([]);
  });

  it('fiche et historique réservés aux amis ; classement soi + amis', async () => {
    const a = await player('Alice'), b = await player('Bob'), c = await player('Chloé');
    await a.call('POST', '/api/friends', { pseudo: 'Bob' });
    await b.call('POST', `/api/friends/${a.id}/accept`);
    await b.call('PUT', '/api/me', save(108, 1, 'druide'));
    day = '2027-01-11';
    await b.call('PUT', '/api/me', save(111, 2, 'druide'));
    await b.call('PUT', '/api/me', save(113, 3, 'druide'));
    await a.call('PUT', '/api/me', save(105, 1));
    await c.call('PUT', '/api/me', save(130, 1));
    const fiche = (await a.call('GET', `/api/players/${b.id}`)).json();
    expect(fiche.champion.cls).toBe('druide');
    expect(fiche.history).toEqual([{ day: '2027-01-10', ilvl: 108, bestKey: 4, raid: 1 }, { day: '2027-01-11', ilvl: 113, bestKey: 4, raid: 1 }]);
    expect((await a.call('GET', `/api/players/${c.id}`)).statusCode).toBe(404);
    const lb = (await a.call('GET', '/api/leaderboard')).json().rows;
    expect(lb.map((r: { pseudo: string; ilvl: number }) => [r.pseudo, r.ilvl])).toEqual([['Bob', 113], ['Alice', 105]]);
  });

  it('sortie avec des amis : +5 Or et +1 recrutement chacun, amis seulement, versé une fois', async () => {
    const a = await player('Alice'), b = await player('Bob'), c = await player('Chloé');
    await a.call('POST', '/api/friends', { pseudo: 'Bob' });
    await b.call('POST', `/api/friends/${a.id}/accept`);
    const r = (await a.call('POST', '/api/outings', { friends: [b.id, c.id] })).json();
    expect(r.credited).toEqual([b.id]);
    await a.call('POST', '/api/outings', { friends: [b.id] });
    expect((await a.call('POST', '/api/outings', { friends: Array(MAX_FRIENDS + 1).fill(b.id) })).statusCode).toBe(400);
    expect((await b.call('GET', '/api/me')).json().pendingGold).toBe(2 * RECRUIT_GOLD);
    expect((await b.call('POST', '/api/me/claim')).json().gold).toBe(2 * RECRUIT_GOLD);
    expect((await b.call('POST', '/api/me/claim')).json().gold).toBe(0);
    expect((await a.call('GET', `/api/players/${b.id}`)).json().recruited).toBe(2);
  });
});
