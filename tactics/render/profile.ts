// Profil du joueur (champion principal, bots, Or, talents, équipement, sac), conservé dans le navigateur.
import { MIN_KEY, keyDelta, rollAffixes } from '../data/dungeon';
import { BOT_PRICE, BOT_SCALE, BOT_UPKEEP, FREE_BOTS, GOLD_WIN, SELL_PRICE, keyGold, settle } from '../data/economy';
import { PERKS, STARTER, avgIlvl, botItems, gearBudget, rollLoot, rollMythicLoot, rollRaidLoot } from '../data/items';
import { RAID_BOSSES, RAID_REWARDS, RAID_SIZE, RENFORT_SCALE } from '../data/raid';
import { TALENTS, defaultTalents } from '../data/talents';
import { CAMPAIGN, CHAPTER_END, companionRoles, type CampaignFight, type CompanionRole } from '../data/campaign';
import { MAX_LEVEL } from '../data/levels';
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
  /** Les 4 héros du groupe : le champion en premier, puis des bots. */
  party: string[];
  /** Classe du champion principal (null : à choisir). */
  main: string | null;
  gold: number;
  /** Classes de bots achetées (ou offertes). */
  bots: string[];
  /** Bots encore offerts à choisir. */
  freeBots: number;
  /** Groupe de raid (6) : le champion, des bots et des renforts. */
  raidParty: string[];
  /** Boss du raid déjà vaincus (identifiants). */
  raidDefeated: string[];
  /** Copies figées des champions d'amis recrutés, par clé « ami-<id> ». */
  friendCopies: Record<string, FriendCopy>;
  /** Heure de la dernière sauvegarde (ms), pour la synchronisation avec le serveur. */
  savedAt: number;
  /** Niveau du champion (1 à 10) ; les bots le suivent. */
  level: number;
  /** Campagne : combats gagnés au moins une fois, et campagne passée. */
  campaign: { done: string[]; skipped: boolean };
}

/** Champion d'un ami tel qu'il était au moment du recrutement. */
export interface FriendCopy { userId: number; pseudo: string; cls: string; talents: string[]; items: Item[]; copiedAt: number }

/** Amis au plus par sortie. */
export const MAX_FRIENDS = 2;
/** Plafond de niveau d'objet d'un champion d'ami : celui du champion +5. */
export const FRIEND_ILVL_MARGIN = 5;
export const friendKey = (userId: number) => `ami-${userId}`;
export const isFriendKey = (k: string) => k.startsWith('ami-');

export const PARTY_SIZE = 4;

export interface KeyState { level: number; index: number; affixes: string[]; best: number }

const newKey = (level: number, index: number, best: number): KeyState => ({ level, index, affixes: rollAffixes(level, index), best });
const starterSet = (k: string) => Object.fromEntries(STARTER[k].map(i => [i.slot, i.uid])) as Record<Slot, string>;

function fresh(): Profile {
  return {
    talents: Object.fromEntries(HERO_KINDS.map(k => [k, defaultTalents(k)])), equipped: {}, items: [], heroicBossWins: 0,
    key: newKey(MIN_KEY, 0, 0), party: [], main: null, gold: 0, bots: [], freeBots: FREE_BOTS, raidParty: [],
    raidDefeated: [], friendCopies: {}, savedAt: 0, level: 1, campaign: { done: [], skipped: false },
  };
}

export function loadProfile(): Profile {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const p = JSON.parse(raw) as Profile;
      if (p.items && p.equipped && p.talents) {
        p.key ??= newKey(MIN_KEY, 0, 0);
        p.friendCopies ??= {};
        p.raidDefeated ??= [];
        p.savedAt ??= 0;
        // sauvegarde d'avant la campagne : champion au niveau 10, tout est débloqué
        if (p.level === undefined) { p.level = MAX_LEVEL; p.campaign = { done: [], skipped: true }; }
        p.campaign ??= { done: [], skipped: false };
        p.party = (p.party ?? []).filter(k => HERO_KINDS.includes(k) || !!p.friendCopies[k]);
        // sauvegarde d'avant le champion principal : il reste à le choisir
        if (p.main === undefined) { p.main = null; p.gold = 0; p.bots = []; p.freeBots = FREE_BOTS; }
        p.bots = p.bots.filter(k => HERO_KINDS.includes(k));
        p.raidParty = (p.raidParty ?? []).filter(k => HERO_KINDS.includes(k) || !!p.friendCopies[k]);
        // talents d'une ancienne version : on remet le premier choix du rang
        for (const k of HERO_KINDS) p.talents[k] = TALENTS[k].map((rank, i) => (rank.some(t => t.id === p.talents[k]?.[i]) ? p.talents[k][i] : rank[0].id));
        return p;
      }
    }
  } catch { /* profil illisible : on repart de zéro */ }
  return fresh();
}

/** Appelé après chaque sauvegarde (synchronisation en ligne). */
let onSave: ((p: Profile) => void) | null = null;
export const setOnSave = (fn: ((p: Profile) => void) | null) => { onSave = fn; };

export function saveProfile(p: Profile, touch = true) {
  if (touch) p.savedAt = Date.now();
  onSave?.(p);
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

/** Budget de statistiques des bots : celui de l'équipement du champion. */
export const botBudget = (p: Profile) => gearBudget(p.main ? equippedItems(p, p.main) : []);

/** Équipement affiché et porté par un héros : celui du champion, ou l'équipement virtuel d'un bot. */
export const heroItems = (p: Profile, kind: string): Item[] => (kind === p.main ? equippedItems(p, kind) : botItems(kind, botBudget(p)));

export function loadouts(p: Profile): Record<string, HeroLoadout> {
  const lo: Record<string, HeroLoadout> = Object.fromEntries(HERO_KINDS.map(k => [k, k === p.main
    ? { talents: [...p.talents[k]], items: equippedItems(p, k), level: p.level }
    : { talents: [...p.talents[k]], items: heroItems(p, k), scale: BOT_SCALE, level: p.level }]));
  for (const [key, c] of Object.entries(p.friendCopies)) {
    lo[key] = { kind: c.cls, name: c.pseudo, talents: [...c.talents], items: c.items.map(it => capItem(it, friendCap(p))) };
  }
  return lo;
}

/** Classe d'un membre du groupe (champion d'ami compris). */
export const kindOf = (p: Profile, key: string) => p.friendCopies[key]?.cls ?? key;
/** Niveau d'objet maximal d'un champion d'ami recruté. */
export const friendCap = (p: Profile) => (p.main ? avgIlvl(equippedItems(p, p.main)) : 100) + FRIEND_ILVL_MARGIN;

/** Objet ramené au plafond : niveau et statistiques réduits en proportion (le type d'armure ne change pas). */
export function capItem(it: Item, cap: number): Item {
  if (it.ilvl <= cap) return it;
  const f = cap / it.ilvl;
  const r = (v: number | undefined) => (v === undefined ? undefined : Math.round(v * f));
  return { ...it, ilvl: cap, power: r(it.power), hp: r(it.hp), stats: Object.fromEntries(Object.entries(it.stats).map(([k, v]) => [k, r(v)])) };
}

/** Identifiants des amis emmenés dans un groupe. */
export const friendIds = (p: Profile, group: string[]) => group.filter(k => p.friendCopies[k]).map(k => p.friendCopies[k].userId);

/** Bots et champions d'amis du groupe (entretien). */
export const partyBots = (p: Profile) => p.party.filter(k => k !== p.main).length;

/**
 * Choisit (ou change) le champion principal. Au premier choix d'une ancienne sauvegarde, le champion garde
 * son équipement et les autres classes du groupe deviennent des bots offerts. Un changement remet l'équipement
 * au niveau de départ ; l'Or, les bots et le record Mythique+ sont conservés. Si la nouvelle classe était un bot,
 * l'ancien champion prend sa place parmi les bots.
 */
export function chooseMain(p: Profile, kind: string) {
  if (p.main === kind) return;
  const old = p.main;
  if (old === null) {
    const legacy = p.party.filter(k => k !== kind && !p.bots.includes(k)).slice(0, Math.max(0, p.freeBots));
    p.bots.push(...legacy);
    p.freeBots -= legacy.length;
    if (!p.equipped[kind] || !equippedItems(p, kind).length) p.equipped[kind] = starterSet(kind);
  } else {
    if (p.bots.includes(kind)) p.bots = [...p.bots.filter(k => k !== kind), old];
    p.items = p.items.filter(i => i.cls !== old && i.cls !== kind);
    delete p.equipped[old];
    p.equipped[kind] = starterSet(kind);
  }
  p.bots = p.bots.filter(k => k !== kind);
  // l'équipement des autres classes ne sert plus : seul celui du champion est gardé
  for (const k of Object.keys(p.equipped)) if (k !== kind) delete p.equipped[k];
  p.items = p.items.filter(i => !i.uid.startsWith('start-') || i.cls === kind);
  for (const it of STARTER[kind]) if (!itemById(p, it.uid)) p.items.push(it);
  p.main = kind;
  p.party = [kind, ...p.party.filter(k => p.bots.includes(k))].slice(0, PARTY_SIZE);
  for (const b of p.bots) if (p.party.length < PARTY_SIZE && !p.party.includes(b)) p.party.push(b);
  saveProfile(p);
}

export const canBuyBot = (p: Profile, kind: string) =>
  !!p.main && kind !== p.main && !p.bots.includes(kind) && (p.freeBots > 0 || p.gold >= BOT_PRICE);

/** Achète (ou prend un bot offert) et l'ajoute au groupe s'il reste de la place. */
export function buyBot(p: Profile, kind: string): boolean {
  if (!canBuyBot(p, kind)) return false;
  if (p.freeBots > 0) p.freeBots--;
  else p.gold -= BOT_PRICE;
  p.bots.push(kind);
  if (p.party.length < PARTY_SIZE) p.party.push(kind);
  saveProfile(p);
  return true;
}

/** Ajoute ou retire un bot ou un champion d'ami du groupe (le champion y reste toujours ; 2 amis au plus). */
export function toggleParty(p: Profile, kind: string) {
  if (kind === p.main) return;
  if (p.party.includes(kind)) p.party = p.party.filter(k => k !== kind);
  else if (p.party.length < PARTY_SIZE && (p.bots.includes(kind) || (p.friendCopies[kind] && friendIds(p, p.party).length < MAX_FRIENDS))) p.party.push(kind);
  saveProfile(p);
}

/** Recrute (ou met à jour) la copie figée du champion d'un ami. */
export function recruitFriend(p: Profile, c: Omit<FriendCopy, 'copiedAt'>) {
  p.friendCopies[friendKey(c.userId)] = { ...c, items: c.items.map(i => ({ ...i })), talents: [...c.talents], copiedAt: Date.now() };
  saveProfile(p);
}

/** Oublie la copie d'un ami (elle quitte aussi les groupes). */
export function dropFriend(p: Profile, userId: number) {
  const key = friendKey(userId);
  delete p.friendCopies[key];
  p.party = p.party.filter(k => k !== key);
  p.raidParty = p.raidParty.filter(k => k !== key);
  saveProfile(p);
}

/** Ce que le serveur publie : le champion tel qu'il est équipé, et les statistiques du classement. */
export function publication(p: Profile) {
  const champion = p.main ? { cls: p.main, talents: [...p.talents[p.main]], items: equippedItems(p, p.main) } : null;
  return { champion, stats: { ilvl: champion ? avgIlvl(champion.items) : 0, bestKey: p.key.best, raid: p.raidDefeated.length } };
}

export function chooseTalent(p: Profile, kind: string, rank: number, id: string) {
  p.talents[kind][rank] = id;
  saveProfile(p);
}

export function equip(p: Profile, uid: string) {
  const it = itemById(p, uid);
  if (!it || it.cls !== p.main) return;
  p.equipped[it.cls][it.slot] = it.uid;
  saveProfile(p);
}

export const sellPrice = (it: Item) => SELL_PRICE[it.rarity];

/** Revend un objet non porté. */
export function sell(p: Profile, uid: string) {
  const it = itemById(p, uid);
  if (!it || isEquipped(p, it)) return;
  p.items = p.items.filter(i => i.uid !== uid);
  p.gold += sellPrice(it);
  saveProfile(p);
}

/** Bilan en Or d'une sortie. */
export interface GoldResult { gains: number; upkeep: number; gold: number }

function pay(p: Profile, gains: number, upkeep: number): GoldResult {
  p.gold = settle(p.gold, gains, upkeep);
  return { gains, upkeep, gold: p.gold };
}

/** Fin d'un combat : Or gagné (victoire) moins l'entretien des bots. */
export function settleCombat(p: Profile, encounterId: string, difficulty: Difficulty, won: boolean): GoldResult {
  const r = pay(p, won ? GOLD_WIN[encounterId]?.[difficulty] ?? 0 : 0, BOT_UPKEEP.combat * partyBots(p));
  saveProfile(p);
  return r;
}

const lootCtx = (p: Profile, firstHeroicBoss: boolean) => ({ classes: p.main ? [p.main] : HERO_KINDS, ownedLegendaries: ownedLegendaries(p), firstHeroicBoss });

/** Tire et range le butin d'une victoire (objets de la classe du champion). */
export function award(p: Profile, encounterId: string, difficulty: Difficulty): Item[] {
  const boss = encounterId === 'gardienne' && difficulty === 'heroique';
  const loot = rollLoot(encounterId, difficulty, lootCtx(p, boss && p.heroicBossWins === 0));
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

export interface KeyResult { inTime: boolean; delta: number; from: number; to: number; loot: Item[]; gold: GoldResult }

/** Fin d'une clé terminée : butin et Or, puis nouvelle clé (+2, +1 ou −1 selon le temps) avec de nouveaux affixes. */
export function completeKey(p: Profile, turns: number, limit: number): KeyResult {
  const from = p.key.level;
  const inTime = turns <= limit;
  const delta = keyDelta(turns, limit);
  const loot = rollMythicLoot(from, inTime, lootCtx(p, false));
  const to = Math.max(MIN_KEY, from + delta);
  p.key = newKey(to, p.key.index + 1, inTime ? Math.max(p.key.best, from) : p.key.best);
  const gold = pay(p, keyGold(from, inTime), BOT_UPKEEP.key * partyBots(p));
  stash(p, loot);
  return { inTime, delta, from, to, loot, gold };
}

/** Clé abandonnée : elle perd un niveau ; l'entretien des bots est dû. */
export function abandonKey(p: Profile): GoldResult {
  p.key = newKey(Math.max(MIN_KEY, p.key.level - 1), p.key.index + 1, p.key.best);
  const gold = pay(p, 0, BOT_UPKEEP.key * partyBots(p));
  saveProfile(p);
  return gold;
}

// ───────────────────────── raid à 6 ─────────────────────────
/** Renforts temporaires possibles : tant que le joueur a moins de 5 bots. */
export const maxRenforts = (p: Profile) => Math.max(0, RAID_SIZE - 1 - p.bots.length);
/** Héros du raid qui n'est ni le champion ni un bot possédé. */
export const isRenfort = (p: Profile, k: string) => k !== p.main && !p.bots.includes(k) && !p.friendCopies[k];

/** Groupe de raid valide : champion en premier, bots possédés, renforts dans la limite ; proposé d'office au premier passage. */
export function raidGroup(p: Profile): string[] {
  if (!p.main) return [];
  const out = [p.main];
  let renforts = 0;
  for (const k of p.raidParty) {
    if (out.length >= RAID_SIZE || out.includes(k) || !(HERO_KINDS.includes(k) || p.friendCopies[k])) continue;
    if (isRenfort(p, k)) { if (renforts >= maxRenforts(p)) continue; renforts++; }
    if (p.friendCopies[k] && friendIds(p, out).length >= MAX_FRIENDS) continue;
    out.push(k);
  }
  if (p.raidParty.length) return out;
  // groupe proposé : bots d'abord, puis renforts
  for (const k of p.bots) if (out.length < RAID_SIZE && !out.includes(k)) out.push(k);
  for (const k of HERO_KINDS) if (out.length < RAID_SIZE && !out.includes(k) && renforts < maxRenforts(p)) { out.push(k); renforts++; }
  return out;
}

/** Ajoute ou retire un héros du groupe de raid (le champion reste). */
export function toggleRaid(p: Profile, kind: string) {
  if (kind === p.main) return;
  const g = raidGroup(p);
  if (g.includes(kind)) p.raidParty = g.filter(k => k !== kind);
  else {
    const renforts = g.filter(k => isRenfort(p, k)).length;
    if (g.length >= RAID_SIZE || (isRenfort(p, kind) && renforts >= maxRenforts(p))) return;
    if (p.friendCopies[kind] && friendIds(p, g).length >= MAX_FRIENDS) return;
    p.raidParty = [...g, kind];
  }
  saveProfile(p);
}

/** Équipement et statistiques du raid : bots −10 %, renforts −20 %. */
export function raidLoadouts(p: Profile): Record<string, HeroLoadout> {
  const lo = loadouts(p);
  for (const k of HERO_KINDS) if (isRenfort(p, k)) lo[k].scale = RENFORT_SCALE;
  return lo;
}

/** Bots possédés dans le groupe de raid (entretien ; les renforts sont gratuits). */
export const raidBots = (p: Profile) => raidGroup(p).filter(k => k !== p.main && !isRenfort(p, k)).length;

/** Fin d'un combat de raid : Or du boss (victoire) moins l'entretien des bots, à chaque tentative. */
export function settleRaidBoss(p: Profile, index: number, won: boolean): GoldResult {
  const r = pay(p, won ? RAID_REWARDS[index].gold : 0, BOT_UPKEEP.raidBoss * raidBots(p));
  saveProfile(p);
  return r;
}

/** Butin d'un boss du raid vaincu (objets de la classe du champion). */
export function awardRaid(p: Profile, index: number): Item[] {
  const loot = rollRaidLoot(index, lootCtx(p, false));
  const id = RAID_BOSSES[index].id;
  if (!p.raidDefeated.includes(id)) p.raidDefeated.push(id);
  stash(p, loot);
  return loot;
}

/** Raid en cours : boss courant, bilan cumulé. */
export interface RaidRun { boss: number; wipes: number; downs: number; loot: Item[]; gains: number; upkeep: number }

// ───────────────────────── campagne ─────────────────────────
/** Prochain combat de campagne à gagner (null : chapitres disponibles terminés). */
export const campaignNext = (p: Profile): CampaignFight | null => CAMPAIGN.find(f => !p.campaign.done.includes(f.id)) ?? null;
/** Le mode Héroïque et les combats libres : après le chapitre 1, ou campagne passée. */
export const heroicUnlocked = (p: Profile) => p.campaign.skipped || p.campaign.done.includes(CHAPTER_END[1]);
/** Mythique+ et raid : après les chapitres 2 et 3 (pas encore disponibles), ou campagne passée. */
export const mythicUnlocked = (p: Profile) => p.campaign.skipped || (!!CHAPTER_END[2] && p.campaign.done.includes(CHAPTER_END[2]));
export const raidUnlocked = (p: Profile) => p.campaign.skipped || (!!CHAPTER_END[3] && p.campaign.done.includes(CHAPTER_END[3]));

/** Passe la campagne : niveau 10, tout débloqué (elle reste jouable pour l'histoire). */
export function skipCampaign(p: Profile) {
  p.campaign.skipped = true;
  p.level = MAX_LEVEL;
  saveProfile(p);
}

/** Compagnon à recruter avant ce combat (rôle), si le groupe est trop petit et qu'un bot offert reste. */
export function companionNeeded(p: Profile, f: CampaignFight): CompanionRole | null {
  if (!p.main || 1 + p.bots.length >= f.size || p.freeBots <= 0) return null;
  return companionRoles(p.main)[Math.min(2, FREE_BOTS - p.freeBots)] ?? null;
}

/** Groupe d'un combat de campagne : le champion puis ses compagnons, dans l'ordre d'arrivée (sans amis). */
export const campaignParty = (p: Profile, f: CampaignFight) => [p.main!, ...p.bots].slice(0, f.size);

export interface CampaignResult { first: boolean; levelFrom: number; levelTo: number; loot: Item[]; gold: GoldResult; chapterDone: number | null }

/** Fin d'un combat de campagne : à la première victoire, niveau, Or et butin (comme le combat Normal correspondant). */
export function settleCampaign(p: Profile, f: CampaignFight, won: boolean): CampaignResult {
  const first = won && !p.campaign.done.includes(f.id);
  const levelFrom = p.level;
  let loot: Item[] = [];
  if (first) {
    p.campaign.done.push(f.id);
    if (f.levelUp) p.level = Math.min(MAX_LEVEL, p.level + 1);
    loot = rollLoot(f.rewardAs, 'normal', lootCtx(p, false));
    p.items.push(...loot);
  }
  const bots = campaignParty(p, f).filter(k => k !== p.main).length;
  const gold = pay(p, first ? GOLD_WIN[f.rewardAs]?.normal ?? 0 : 0, BOT_UPKEEP.combat * bots);
  stash(p, []);
  const chapterDone = first ? Number(Object.entries(CHAPTER_END).find(([, id]) => id === f.id)?.[0] ?? 0) || null : null;
  return { first, levelFrom, levelTo: p.level, loot, gold, chapterDone };
}
