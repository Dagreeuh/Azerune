// Profil du joueur (talents, équipement, sac), conservé dans le navigateur.
import { MIN_KEY, keyDelta, rollAffixes } from '../data/dungeon';
import { PERKS, STARTER, rollLoot, rollMythicLoot } from '../data/items';
import { TALENTS, defaultTalents } from '../data/talents';
import type { Difficulty, HeroLoadout, Item, Slot } from '../engine/types';

const KEY = 'tactics-profil-v1';
export const HERO_KINDS = Object.keys(TALENTS);
const BAG_MAX = 40;

export interface Profile {
  talents: Record<string, string[]>;
  equipped: Record<string, Record<Slot, string>>;
  items: Item[];
  heroicBossWins: number;
  /** Clé Mythique+ en poche. */
  key: KeyState;
  /** Les 4 héros du groupe. */
  party: string[];
}

export const PARTY_SIZE = 4;
const DEFAULT_PARTY = ['guerrier', 'pretre', 'voleur', 'mage'];

export interface KeyState { level: number; index: number; affixes: string[]; best: number }

const newKey = (level: number, index: number, best: number): KeyState => ({ level, index, affixes: rollAffixes(level, index), best });

function fresh(): Profile {
  const p: Profile = { talents: {}, equipped: {}, items: [], heroicBossWins: 0, key: newKey(MIN_KEY, 0, 0), party: [...DEFAULT_PARTY] };
  for (const k of HERO_KINDS) {
    p.talents[k] = defaultTalents(k);
    p.items.push(...STARTER[k]);
    p.equipped[k] = Object.fromEntries(STARTER[k].map(i => [i.slot, i.uid])) as Record<Slot, string>;
  }
  return p;
}

export function loadProfile(): Profile {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const p = JSON.parse(raw) as Profile;
      if (p.items && p.equipped && p.talents) {
        // talents d'une ancienne version : on remet le premier choix du rang
        p.key ??= newKey(MIN_KEY, 0, 0);
        p.party = (p.party ?? DEFAULT_PARTY).filter(k => HERO_KINDS.includes(k));
        // classe ajoutée depuis la sauvegarde : talents et équipement de départ
        for (const k of HERO_KINDS) if (!p.equipped[k]) {
          p.items.push(...STARTER[k]);
          p.equipped[k] = Object.fromEntries(STARTER[k].map(i => [i.slot, i.uid])) as Record<Slot, string>;
        }
        for (const k of HERO_KINDS) p.talents[k] = TALENTS[k].map((rank, i) => (rank.some(t => t.id === p.talents[k]?.[i]) ? p.talents[k][i] : rank[0].id));
        return p;
      }
    }
  } catch { /* profil illisible : on repart de zéro */ }
  return fresh();
}

export function saveProfile(p: Profile) {
  try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* stockage indisponible */ }
}

export function resetProfile(): Profile {
  const p = fresh();
  saveProfile(p);
  return p;
}

export const itemById = (p: Profile, uid: string) => p.items.find(i => i.uid === uid);
export const equippedItems = (p: Profile, kind: string): Item[] =>
  Object.values(p.equipped[kind] ?? {}).map(uid => itemById(p, uid)).filter((i): i is Item => !!i);
export const isEquipped = (p: Profile, it: Item) => p.equipped[it.cls]?.[it.slot] === it.uid;

export function loadouts(p: Profile): Record<string, HeroLoadout> {
  return Object.fromEntries(HERO_KINDS.map(k => [k, { talents: [...p.talents[k]], items: equippedItems(p, k) }]));
}

/** Ajoute ou retire un héros du groupe (4 au maximum). */
export function toggleParty(p: Profile, kind: string) {
  if (p.party.includes(kind)) p.party = p.party.filter(k => k !== kind);
  else if (p.party.length < PARTY_SIZE) p.party.push(kind);
  saveProfile(p);
}

export function chooseTalent(p: Profile, kind: string, rank: number, id: string) {
  p.talents[kind][rank] = id;
  saveProfile(p);
}

export function equip(p: Profile, uid: string) {
  const it = itemById(p, uid);
  if (!it) return;
  p.equipped[it.cls][it.slot] = it.uid;
  saveProfile(p);
}

export function discard(p: Profile, uid: string) {
  const it = itemById(p, uid);
  if (!it || isEquipped(p, it)) return;
  p.items = p.items.filter(i => i.uid !== uid);
  saveProfile(p);
}

/** Tire et range le butin d'une victoire. */
export function award(p: Profile, encounterId: string, difficulty: Difficulty): Item[] {
  const boss = encounterId === 'gardienne' && difficulty === 'heroique';
  const loot = rollLoot(encounterId, difficulty, { classes: HERO_KINDS, ownedLegendaries: ownedLegendaries(p), firstHeroicBoss: boss && p.heroicBossWins === 0 });
  if (boss) p.heroicBossWins++;
  stash(p, loot);
  return loot;
}

const ownedLegendaries = (p: Profile) => p.items.map(i => i.perk).filter((x): x is string => !!x && !!PERKS[x]?.legendary);

/** Range des objets dans le sac et sauvegarde. */
function stash(p: Profile, loot: Item[]) {
  p.items.push(...loot);
  // sac plein : on jette les plus vieux objets non équipés
  while (p.items.filter(i => !isEquipped(p, i)).length > BAG_MAX) {
    const old = p.items.find(i => !isEquipped(p, i) && !i.uid.startsWith('start-'));
    if (!old) break;
    p.items = p.items.filter(i => i !== old);
  }
  saveProfile(p);
}

/** Clé en cours : niveau et affixes figés au lancement, temps cumulé des salles terminées. */
export interface KeyRun { level: number; affixes: string[]; room: number; turns: number; downs: number; wipes: number }

export interface KeyResult { inTime: boolean; delta: number; from: number; to: number; loot: Item[] }

/** Fin d'une clé terminée : butin, puis nouvelle clé (+2, +1 ou −1 selon le temps) avec de nouveaux affixes. */
export function completeKey(p: Profile, turns: number, limit: number): KeyResult {
  const from = p.key.level;
  const inTime = turns <= limit;
  const delta = keyDelta(turns, limit);
  const loot = rollMythicLoot(from, inTime, { classes: HERO_KINDS, ownedLegendaries: ownedLegendaries(p), firstHeroicBoss: false });
  const to = Math.max(MIN_KEY, from + delta);
  p.key = newKey(to, p.key.index + 1, inTime ? Math.max(p.key.best, from) : p.key.best);
  stash(p, loot);
  return { inTime, delta, from, to, loot };
}

/** Clé abandonnée : elle perd un niveau. */
export function abandonKey(p: Profile) {
  p.key = newKey(Math.max(MIN_KEY, p.key.level - 1), p.key.index + 1, p.key.best);
  saveProfile(p);
}
