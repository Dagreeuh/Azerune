// Partie en ligne : compte, sauvegarde sur le serveur, amis, fiches, classement, recrutements.
// Sans serveur (artefact, fichier local), tout reste hors ligne et le jeu fonctionne comme avant.
import type { Item } from '../engine/types';
import { type Profile, loadProfile, publication, saveProfile } from './profile';

const API = '/api';

export interface Session { id: number; pseudo: string }
export interface FriendRow { id: number; pseudo: string; cls: string | null; ilvl: number | null }
export interface Friends { friends: FriendRow[]; incoming: { id: number; pseudo: string }[]; outgoing: { id: number; pseudo: string }[] }
export interface Champion { cls: string; talents: string[]; items: Item[] }
export interface Stats { ilvl: number; bestKey: number; raid: number }
export interface HistoryPoint { day: string; ilvl: number; bestKey: number; raid: number }
export interface PlayerSheet { id: number; pseudo: string; champion: Champion | null; stats: Stats | null; recruited: number; history: HistoryPoint[] }
export interface LeaderRow { id: number; pseudo: string; cls: string | null; ilvl: number; bestKey: number; raid: number; recruited: number }

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

async function call<T>(method: string, path: string, body?: unknown, timeout = 8000): Promise<T> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeout);
  try {
    const r = await fetch(API + path, {
      method, signal: ctl.signal, credentials: 'same-origin',
      headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw new ApiError(r.status, (data as { error?: string }).error ?? `Erreur ${r.status}`);
    return data as T;
  } catch (e) {
    if (e instanceof ApiError) throw e;
    throw new ApiError(0, 'Serveur injoignable');
  } finally {
    clearTimeout(t);
  }
}

export class Online {
  /** Un serveur répond (sinon : mode hors ligne, aucune option en ligne affichée). */
  available = false;
  session: Session | null = null;
  /** Message à montrer une fois (Or des recrutements reçu, sauvegarde récupérée…). */
  notice: string | null = null;
  private saving: Promise<void> | null = null;
  private again = false;

  /** Cherche le serveur et la session ; renvoie le profil à utiliser (local, ou celui du serveur s'il est plus récent). */
  async init(p: Profile): Promise<Profile> {
    try {
      await call('GET', '/health', undefined, 3000);
      this.available = true;
    } catch { return p; }
    try {
      return await this.adopt(p);
    } catch { return p; }
  }

  async login(pseudo: string, password: string, p: Profile): Promise<Profile> {
    await call<Session>('POST', '/login', { pseudo, password });
    return this.adopt(p, true);
  }

  /** Nouveau compte : le profil local devient celui du compte. */
  async register(pseudo: string, password: string, p: Profile): Promise<Profile> {
    await call<Session>('POST', '/register', { pseudo, password });
    return this.adopt(p);
  }

  async logout() {
    await call('POST', '/logout').catch(() => undefined);
    this.session = null;
  }

  /**
   * Session ouverte : encaisse l'Or des recrutements et publie le champion.
   * À la connexion, la sauvegarde du compte remplace celle du navigateur (gardée en copie) ;
   * ensuite, c'est la plus récente qui gagne (parties jouées hors ligne).
   */
  private async adopt(local: Profile, login = false): Promise<Profile> {
    const me = await call<{ id: number; pseudo: string; profile: Profile | null; savedAt: number }>('GET', '/me');
    this.session = { id: me.id, pseudo: me.pseudo };
    let p = local;
    if (me.profile && (login || me.savedAt > local.savedAt)) {
      if (login && local.main) localStorage.setItem('tactics-profil-v1-avant-connexion', JSON.stringify(local));
      localStorage.setItem('tactics-profil-v1', JSON.stringify(me.profile));
      p = loadProfile();
      p.savedAt = me.savedAt;
      if (local.main) this.notice = login ? 'Sauvegarde du compte chargée.' : 'Sauvegarde du serveur chargée (plus récente que celle de ce navigateur).';
    }
    await this.claim(p);
    await this.push(p);
    return p;
  }

  /** Or gagné quand des amis ont emmené votre champion. */
  private async claim(p: Profile) {
    const { gold } = await call<{ gold: number }>('POST', '/me/claim');
    if (gold > 0) {
      p.gold += gold;
      saveProfile(p);
      this.notice = `Vos amis ont emmené votre champion : +${gold} Or.`;
    }
  }

  /** Sauvegarde différée : regroupe les changements rapprochés (talents, équipement…). */
  private timer: ReturnType<typeof setTimeout> | null = null;
  schedule(p: Profile, delay = 1500) {
    if (!this.session) return;
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => { this.timer = null; void this.push(p); }, delay);
  }

  /** Sauvegarde le profil sur le serveur (une seule requête à la fois, la dernière version gagne). */
  push(p: Profile): Promise<void> {
    if (!this.session) return Promise.resolve();
    if (this.saving) { this.again = true; return this.saving; }
    this.saving = (async () => {
      do {
        this.again = false;
        const body = { profile: p, savedAt: p.savedAt, ...publication(p) };
        try {
          await call('PUT', '/me', body);
        } catch (e) {
          if (e instanceof ApiError && e.status === 401) this.session = null;
          // 409 : un autre appareil a sauvegardé plus récemment ; on le récupérera à la prochaine connexion
        }
      } while (this.again);
      this.saving = null;
    })();
    return this.saving;
  }

  /** Fin d'une sortie : les amis emmenés reçoivent leur Or. */
  async outing(friendIds: number[]) {
    if (!this.session || !friendIds.length) return;
    await call('POST', '/outings', { friends: friendIds }).catch(() => undefined);
  }

  friends = () => call<Friends>('GET', '/friends');
  addFriend = (pseudo: string) => call<{ status: string; pseudo: string }>('POST', '/friends', { pseudo });
  accept = (id: number) => call('POST', `/friends/${id}/accept`);
  remove = (id: number) => call('DELETE', `/friends/${id}`);
  player = (id: number) => call<PlayerSheet>('GET', `/players/${id}`);
  leaderboard = () => call<{ rows: LeaderRow[] }>('GET', '/leaderboard');
}
