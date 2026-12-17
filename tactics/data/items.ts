// Équipement : objets de départ, effets épiques et légendaires, génération du butin.
import type { Difficulty, HeroLoadout, Item, Rarity, SecStat, Slot } from '../engine/types';
import { dungeonIlvl } from './dungeon';
import { RAID_REWARDS } from './raid';
import { defaultTalents } from './talents';

export const SLOTS: Slot[] = ['arme', 'armure', 'bijou'];
export const SLOT_NAME: Record<Slot, string> = { arme: 'Arme', armure: 'Armure', bijou: 'Bijou' };
export const SEC_NAME: Record<SecStat, string> = { crit: 'Critique', haste: 'Hâte', mastery: 'Maîtrise', versa: 'Polyvalence' };
const SECS: SecStat[] = ['crit', 'haste', 'mastery', 'versa'];

export const RARITY: Record<Rarity, { name: string; mult: number; color: string }> = {
  commun: { name: 'Commun', mult: 1, color: '#d6d3d1' },
  inhabituel: { name: 'Inhabituel', mult: 1.08, color: '#4ade80' },
  rare: { name: 'Rare', mult: 1.16, color: '#60a5fa' },
  epique: { name: 'Épique', mult: 1.24, color: '#c084fc' },
  legendaire: { name: 'Légendaire', mult: 1.32, color: '#fb923c' },
};

/** Type d'armure par classe et réduction des dégâts associée. */
export const ARMOR_TYPE: Record<string, { name: string; value: number }> = {
  guerrier: { name: 'Plaque', value: 0.35 },
  voleur: { name: 'Cuir', value: 0.15 },
  pretre: { name: 'Tissu', value: 0.08 },
  mage: { name: 'Tissu', value: 0.08 },
  chasseur: { name: 'Mailles', value: 0.25 },
  chaman: { name: 'Mailles', value: 0.25 },
  druide: { name: 'Cuir', value: 0.15 },
  paladin: { name: 'Plaque', value: 0.35 },
};

// ───────────── effets ─────────────
export interface PerkDef { id: string; name: string; desc: string; slot: Slot; cls?: string; ability?: string; legendary?: boolean }

export const PERKS: Record<string, PerkDef> = {
  // épiques (toutes classes)
  braiseVorace: { id: 'braiseVorace', name: 'Braise vorace', slot: 'arme', desc: 'Vos coups critiques appliquent 1 cumul de Saignement.' },
  coeurBraise: { id: 'coeurBraise', name: 'Cœur de braise', slot: 'armure', desc: 'La première fois du combat que vous passez sous 30 % de PV : bouclier égal à 80 % de votre Puissance.' },
  sceauElan: { id: 'sceauElan', name: 'Sceau de l’élan', slot: 'bijou', desc: 'Vos combos rapportent +5 d’Élan.' },
  // légendaires (une par spé, modifient une capacité)
  corRempart: { id: 'corRempart', name: 'Cor du dernier rempart', slot: 'bijou', cls: 'guerrier', ability: 'rempart', legendary: true, desc: 'Rempart provoque tous les ennemis à 2 cases ou moins.' },
  psautierAube: { id: 'psautierAube', name: 'Psautier de l’aube', slot: 'bijou', cls: 'pretre', ability: 'egide', legendary: true, desc: 'Égide protège aussi les alliés adjacents à la cible (50 % de la valeur).' },
  crocSilence: { id: 'crocSilence', name: 'Croc du silence', slot: 'arme', cls: 'voleur', ability: 'execution', legendary: true, desc: 'Une Exécution à 5 points de combo réinitialise Glissement.' },
  coeurHiver: { id: 'coeurHiver', name: 'Cœur de l’hiver', slot: 'arme', cls: 'mage', ability: 'trait', legendary: true, desc: 'Trait de givre rebondit sur un 2ᵉ ennemi à 3 cases (60 % des dégâts, Ralenti).' },
  crocMeute: { id: 'crocMeute', name: 'Croc de la meute', slot: 'arme', cls: 'chasseur', ability: 'assautSauvage', legendary: true, desc: 'Assaut sauvage fait aussi mordre le Fauve : il bondit au contact de la cible, où qu’il soit.' },
  conqueAbysses: { id: 'conqueAbysses', name: 'Conque des abysses', slot: 'bijou', cls: 'chaman', ability: 'reflux', legendary: true, desc: 'Reflux ne détruit plus le totem : il pulse et sa durée repart à zéro.' },
  etendardAube: { id: 'etendardAube', name: 'Étendard de l’aube', slot: 'bijou', cls: 'paladin', ability: 'changerAura', legendary: true, desc: 'Quand vous changez d’aura, l’ancienne reste active jusqu’au début de votre prochain tour : Rempart et Ardeur jouent ensemble.' },
  graineEpine: { id: 'graineEpine', name: 'Graine d’épine', slot: 'arme', cls: 'druide', ability: 'bourgeon', legendary: true, desc: 'Quand une de vos Régénérations fleurit, les ennemis adjacents à l’allié sont Ralentis (Gelés s’ils l’étaient déjà).' },
};

const EPIC_BY_SLOT: Record<Slot, string> = { arme: 'braiseVorace', armure: 'coeurBraise', bijou: 'sceauElan' };

// ───────────── objets de départ (niveau 100, communs) ─────────────
const starter = (cls: string, slot: Slot, name: string, o: Partial<Item>): Item => ({
  uid: `start-${cls}-${slot}`, cls, slot, name, ilvl: 100, rarity: 'commun', stats: {}, ...o,
});

export const STARTER: Record<string, Item[]> = {
  guerrier: [
    starter('guerrier', 'arme', 'Épée de garnison', { power: 20, stats: { mastery: 10, versa: 10 } }),
    starter('guerrier', 'armure', 'Harnois de recrue', { hp: 60, armor: ARMOR_TYPE.guerrier.value, stats: { mastery: 10 } }),
    starter('guerrier', 'bijou', 'Anneau de cuivre', { stats: { crit: 10 } }),
  ],
  pretre: [
    starter('pretre', 'arme', 'Bâton de novice', { power: 20, stats: { mastery: 10, haste: 10 } }),
    starter('pretre', 'armure', 'Robe de lin', { hp: 60, armor: ARMOR_TYPE.pretre.value, stats: { haste: 5 } }),
    starter('pretre', 'bijou', 'Pendentif d’étain', { stats: { crit: 10, mastery: 10, versa: 5 } }),
  ],
  voleur: [
    starter('voleur', 'arme', 'Dagues usées', { power: 20, stats: { crit: 15, haste: 5 } }),
    starter('voleur', 'armure', 'Jaque de cuir', { hp: 60, armor: ARMOR_TYPE.voleur.value, stats: { mastery: 10 } }),
    starter('voleur', 'bijou', 'Bague terne', { stats: { crit: 10, haste: 5, mastery: 5, versa: 5 } }),
  ],
  mage: [
    starter('mage', 'arme', 'Baguette d’apprenti', { power: 20, stats: { mastery: 10, crit: 10 } }),
    starter('mage', 'armure', 'Robe d’étudiant', { hp: 60, armor: ARMOR_TYPE.mage.value, stats: { haste: 5 } }),
    starter('mage', 'bijou', 'Orbe fêlé', { stats: { crit: 5, mastery: 10, versa: 5 } }),
  ],
  chasseur: [
    starter('chasseur', 'arme', 'Arc et hachettes de pisteur', { power: 20, stats: { crit: 10, mastery: 10 } }),
    starter('chasseur', 'armure', 'Cotte de mailles rapiécée', { hp: 60, armor: ARMOR_TYPE.chasseur.value, stats: { haste: 5 } }),
    starter('chasseur', 'bijou', 'Croc monté en pendentif', { stats: { crit: 10, versa: 10 } }),
  ],
  chaman: [
    starter('chaman', 'arme', 'Masse de galets', { power: 20, stats: { mastery: 10, haste: 10 } }),
    starter('chaman', 'armure', 'Broigne d’écailles', { hp: 60, armor: ARMOR_TYPE.chaman.value, stats: { mastery: 5 } }),
    starter('chaman', 'bijou', 'Coquillage poli', { stats: { crit: 10, mastery: 10, versa: 5 } }),
  ],
  paladin: [
    starter('paladin', 'arme', 'Masse d’écuyer', { power: 20, stats: { mastery: 15, versa: 5 } }),
    starter('paladin', 'armure', 'Harnois de novice', { hp: 60, armor: ARMOR_TYPE.paladin.value, stats: { versa: 10 } }),
    starter('paladin', 'bijou', 'Sceau de cuivre', { stats: { crit: 5, mastery: 5 } }),
  ],
  druide: [
    starter('druide', 'arme', 'Bâton de saule', { power: 20, stats: { mastery: 15, haste: 5 } }),
    starter('druide', 'armure', 'Tunique de peaux', { hp: 60, armor: ARMOR_TYPE.druide.value, stats: { haste: 5 } }),
    starter('druide', 'bijou', 'Gland sculpté', { stats: { crit: 5, mastery: 10, versa: 10 } }),
  ],
};

/** Budget de statistiques d'un équipement (niveau d'objet × rareté), moyenne des pièces portées. */
export const gearBudget = (items: Item[]) => (items.length ? items.reduce((a, i) => a + i.ilvl * RARITY[i.rarity].mult, 0) / items.length : 100);

/** Équipement virtuel d'un bot : l'équipement de départ de sa classe, mis à l'échelle du budget donné. */
export function botItems(cls: string, budget: number): Item[] {
  const f = budget / 100;
  return (STARTER[cls] ?? []).map(it => ({
    ...it, uid: `bot-${cls}-${it.slot}`, ilvl: Math.round(budget),
    power: it.power !== undefined ? Math.round(it.power * f) : undefined,
    hp: it.hp !== undefined ? Math.round(it.hp * f) : undefined,
    stats: Object.fromEntries(Object.entries(it.stats).map(([k, v]) => [k, Math.round((v ?? 0) * f)])),
  }));
}

export const defaultLoadout = (cls: string): HeroLoadout => ({ talents: [], items: STARTER[cls] ?? [] });
export const startingLoadout = (cls: string): HeroLoadout => ({ talents: defaultTalents(cls), items: STARTER[cls] ?? [] });

/** Totaux apportés par une liste d'objets. */
export function gearTotals(items: Item[]) {
  const t = { power: 0, hp: 0, armor: 0, crit: 0, haste: 0, mastery: 0, versa: 0 };
  for (const it of items) {
    t.power += it.power ?? 0;
    t.hp += it.hp ?? 0;
    t.armor = Math.max(t.armor, it.armor ?? 0);
    for (const k of SECS) t[k] += it.stats[k] ?? 0;
  }
  return t;
}

export const avgIlvl = (items: Item[]) => (items.length ? Math.round(items.reduce((a, i) => a + i.ilvl, 0) / items.length) : 0);

// ───────────── butin ─────────────
const BASE_NAME: Record<string, Record<Slot, string>> = {
  guerrier: { arme: 'Épée longue', armure: 'Cuirasse', bijou: 'Chevalière' },
  pretre: { arme: 'Sceptre', armure: 'Robe brodée', bijou: 'Médaillon' },
  voleur: { arme: 'Lames jumelles', armure: 'Brigandine', bijou: 'Anneau d’ombre' },
  mage: { arme: 'Bâton runique', armure: 'Robe d’arcaniste', bijou: 'Focalisateur' },
  chasseur: { arme: 'Arc de traque', armure: 'Haubert', bijou: 'Talisman de croc' },
  chaman: { arme: 'Masse des marées', armure: 'Broigne', bijou: 'Amulette de nacre' },
  druide: { arme: 'Bâton noueux', armure: 'Tunique sylvestre', bijou: 'Graine d’ambre' },
  paladin: { arme: 'Masse bénie', armure: 'Harnois doré', bijou: 'Sceau de serment' },
};
const SUFFIX: Record<SecStat, string> = { crit: 'de précision', haste: 'de célérité', mastery: 'de maîtrise', versa: 'de polyvalence' };

const LOOT: Record<string, Record<Difficulty, { ilvl: number; count: number }>> = {
  avantPoste: { normal: { ilvl: 103, count: 1 }, heroique: { ilvl: 108, count: 1 } },
  forge: { normal: { ilvl: 103, count: 1 }, heroique: { ilvl: 108, count: 1 } },
  gardienne: { normal: { ilvl: 108, count: 2 }, heroique: { ilvl: 115, count: 2 } },
};
const RARITY_ROLL: Record<Difficulty, [Rarity, number][]> = {
  normal: [['inhabituel', 55], ['rare', 35], ['epique', 10]],
  heroique: [['inhabituel', 35], ['rare', 45], ['epique', 20]],
};

const pick = <T>(arr: T[], r: () => number) => arr[Math.floor(r() * arr.length)];

/** Crée un objet aux statistiques aléatoires selon son niveau et sa rareté. */
export function makeItem(cls: string, slot: Slot, ilvl: number, rarity: Rarity, r: () => number, perk?: string): Item {
  const B = ilvl * RARITY[rarity].mult;
  const stats: Partial<Record<SecStat, number>> = {};
  const split = (total: number, n: number) => {
    const pool = [...SECS];
    const chosen: SecStat[] = [];
    for (let i = 0; i < n; i++) chosen.push(pool.splice(Math.floor(r() * pool.length), 1)[0]);
    const a = n === 1 ? total : Math.round(total * (0.4 + r() * 0.2));
    stats[chosen[0]] = a;
    if (n === 2) stats[chosen[1]] = total - a;
  };
  const it: Item = { uid: `i${Math.floor(r() * 1e9).toString(36)}${Date.now().toString(36).slice(-3)}`, cls, slot, name: '', ilvl, rarity, stats };
  if (slot === 'arme') { it.power = Math.round(0.2 * B); split(Math.round(0.2 * B), 2); }
  if (slot === 'armure') { it.hp = Math.round(0.6 * B); it.armor = ARMOR_TYPE[cls].value; split(Math.round(0.1 * B), 1); }
  if (slot === 'bijou') split(Math.round(0.25 * B), 2);
  const main = (Object.entries(stats) as [SecStat, number][]).sort((a, b) => b[1] - a[1])[0][0];
  it.perk = perk;
  it.name = perk && PERKS[perk].legendary ? PERKS[perk].name : `${BASE_NAME[cls][slot]} ${SUFFIX[main]}`;
  return it;
}

export interface LootContext {
  classes: string[];
  ownedLegendaries: string[];   // effets légendaires déjà possédés
  firstHeroicBoss: boolean;     // première victoire Héroïque contre la Gardienne
}

interface RollCfg { ilvl: number; count: number; weights: [Rarity, number][]; legendary: boolean; guarantee: boolean }

function rollItems(cfg: RollCfg, ctx: LootContext, r: () => number): Item[] {
  const out: Item[] = [];
  const legPool = Object.values(PERKS).filter(p => p.legendary && ctx.classes.includes(p.cls!) && !ctx.ownedLegendaries.includes(p.id));
  for (let i = 0; i < cfg.count; i++) {
    if (cfg.legendary && legPool.length && ((i === 0 && cfg.guarantee) || r() < 0.15)) {
      const p = legPool.splice(Math.floor(r() * legPool.length), 1)[0];
      out.push(makeItem(p.cls!, p.slot, cfg.ilvl, 'legendaire', r, p.id));
      continue;
    }
    let roll = r() * 100;
    let rarity: Rarity = 'inhabituel';
    for (const [k, w] of cfg.weights) { if (roll < w) { rarity = k; break; } roll -= w; }
    const cls = pick(ctx.classes, r);
    const slot = pick(SLOTS, r);
    const perk = rarity === 'epique' && r() < 0.6 ? EPIC_BY_SLOT[slot] : undefined;
    out.push(makeItem(cls, slot, cfg.ilvl, rarity, r, perk));
  }
  return out;
}

/** Butin d'une victoire. */
export function rollLoot(encounterId: string, difficulty: Difficulty, ctx: LootContext, r: () => number = Math.random): Item[] {
  const cfg = LOOT[encounterId]?.[difficulty] ?? { ilvl: 100, count: 1 };
  const boss = encounterId === 'gardienne' && difficulty === 'heroique';
  return rollItems({ ...cfg, weights: RARITY_ROLL[difficulty], legendary: boss, guarantee: ctx.firstHeroicBoss }, ctx, r);
}

/** Butin d'un boss du raid (n° 0 à 2) : rareté de l'Héroïque, légendaire possible sur le dernier. */
export function rollRaidLoot(index: number, ctx: LootContext, r: () => number = Math.random): Item[] {
  const rw = RAID_REWARDS[index];
  return rollItems({ ilvl: rw.ilvl, count: rw.count, weights: RARITY_ROLL.heroique, legendary: rw.legendary > 0, guarantee: false }, ctx, r);
}

/** Butin de fin de Mythique+ : 2 objets, +1 dans les temps ; meilleure rareté avec le niveau de clé. */
export function rollMythicLoot(level: number, inTime: boolean, ctx: LootContext, r: () => number = Math.random): Item[] {
  const epic = Math.min(50, 20 + 3 * (level - 2));
  const weights: [Rarity, number][] = [['inhabituel', Math.max(10, 35 - 3 * (level - 2))], ['rare', 45], ['epique', epic]];
  return rollItems({ ilvl: dungeonIlvl(level), count: inTime ? 3 : 2, weights, legendary: true, guarantee: false }, ctx, r);
}
