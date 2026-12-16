// Profil du joueur (talents, équipement, sac), conservé dans le navigateur.
import { PERKS, STARTER, rollLoot } from '../data/items';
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
}

function fresh(): Profile {
  const p: Profile = { talents: {}, equipped: {}, items: [], heroicBossWins: 0 };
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
  const owned = p.items.map(i => i.perk).filter((x): x is string => !!x && !!PERKS[x]?.legendary);
  const loot = rollLoot(encounterId, difficulty, { classes: HERO_KINDS, ownedLegendaries: owned, firstHeroicBoss: boss && p.heroicBossWins === 0 });
  if (boss) p.heroicBossWins++;
  p.items.push(...loot);
  // sac plein : on jette les plus vieux objets non équipés
  while (p.items.filter(i => !isEquipped(p, i)).length > BAG_MAX) {
    const old = p.items.find(i => !isEquipped(p, i) && !i.uid.startsWith('start-'));
    if (!old) break;
    p.items = p.items.filter(i => i !== old);
  }
  saveProfile(p);
  return loot;
}
