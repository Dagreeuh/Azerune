import { ABILITIES, K, REACTIONS, TIME_COST } from '../data/abilities';
import { TEMPLATES } from '../data/units';
import { PERKS, defaultLoadout, gearTotals } from '../data/items';
import { MAX_LEVEL, kitAt } from '../data/levels';
import { RESOURCE_MAX } from '../data/talents';
import { TIME_PER_TURN, keyScale } from '../data/dungeon';
import { STATUS_INFO } from '../data/statuses';
import { planIntent, runAI } from './ai';
import { DIRS, areaCells, dist, eq, hasLos, idx, inBounds, isBlocked, opposite, reachable, unitAt } from './grid';
import type {
  AbilityDef, BattleEvent, BattleState, Difficulty, EncounterDef, HeroLoadout, MythicMods, Pos, PreviewEntry, ReactionDef, Status, StatusId, Tier, Unit, Zone,
} from './types';

export const DIFFICULTY: Record<Difficulty, { name: string; enemy: number }> = {
  normal: { name: 'Normal', enemy: 0.9 },
  heroique: { name: 'Héroïque', enemy: 1.14 },
};

const TIER_RANK: Record<Tier, number> = { R: 0, N: 1, L: 2 };
/** Origine des dégâts « hors capacité » pour le compteur. */
const KIND_CAUSE: Record<string, string> = { sacre: 'solSacre', fire: 'feu', bleed: 'saignement', frost: 'grele', sanction: 'sanction', riposte: 'riposte', thorns: 'ronces', isolement: 'isolement' };
/** Soufflets de la Forgeronne / de l'Avatar : un tous les N tours du boss. */
const SOUFFLET_EVERY: Record<string, number> = { forgeronne: 4, avatar: 6 };
/** Avatar : Effondrement forcé sous ces seuils de PV. */
const COLLAPSE_AT = [0.6, 0.3];
const INTERRUPTS = ['heurtInterruptif', 'coupSec', 'dissipation', 'cisaille', 'coupPommeau'];
/** Distance « en carré » (diagonales comprises), pour les auras des totems. */
const cheb = (a: Pos, b: Pos) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
/** Case de départ « par défaut » de chaque rôle, d'après la classe pilote qui l'occupait. */
const ROLE_SLOT: Record<string, string> = { tank: 'guerrier', healer: 'pretre', melee: 'voleur', ranged: 'mage' };
/** Attaques du Chasseur et leur portée (1 : corps à corps, 2 : distance) pour la Traque. */
const HUNT_RANGE: Record<string, number> = { tirVise: 2, harpon: 2, taillade: 1, assautSauvage: 1 };
/** Soins du Druide : jamais sur un compagnon ni un totem. */
const DRUID_HEALS = ['bourgeon', 'seveVive', 'eclosion'];

/**
 * Place les héros du groupe sur les cases de départ de la rencontre (par classe, sinon par rôle).
 * Un membre du groupe est une classe (« mage ») ou un champion d'ami (« ami-12 ») dont `kindOf` donne la classe.
 */
export function heroPlacement(enc: EncounterDef, party: string[], kindOf: (key: string) => string = k => k): [string, Pos][] {
  const slots = { ...enc.heroes };
  const out: [string, Pos][] = [];
  const rest: string[] = [];
  for (const k of party) if (slots[kindOf(k)]) { out.push([k, slots[kindOf(k)]]); delete slots[kindOf(k)]; } else rest.push(k);
  for (const k of rest) {
    const pref = ROLE_SLOT[TEMPLATES[kindOf(k)].role];
    // 2ᵉ tank (Paladin et Guerrier) : à côté de la case du premier
    const near = pref && !slots[pref] && enc.heroes[pref] ? freeNear(enc, enc.heroes[pref], [...out.map(o => o[1]), ...Object.values(slots)]) : undefined;
    if (near) { out.push([k, near]); continue; }
    const key = pref && slots[pref] ? pref : Object.keys(slots)[0];
    if (!key) continue;
    out.push([k, slots[key]]);
    delete slots[key];
  }
  return out;
}

/** Case libre la plus proche de `p` (ni mur, ni ennemi, ni case déjà prise). */
function freeNear(enc: EncounterDef, p: Pos, taken: Pos[]): Pos | undefined {
  let best: Pos | undefined;
  for (let y = 0; y < enc.height; y++) for (let x = 0; x < enc.width; x++) {
    const c = { x, y };
    if ('#B'.includes(enc.map[y][x]) || taken.some(t => eq(t, c)) || enc.enemies.some(e => eq(e.pos, c))) continue;
    const d = Math.max(Math.abs(x - p.x), Math.abs(y - p.y)) * 10 + Math.abs(x - p.x) + Math.abs(y - p.y);
    const bd = best ? Math.max(Math.abs(best.x - p.x), Math.abs(best.y - p.y)) * 10 + Math.abs(best.x - p.x) + Math.abs(best.y - p.y) : Infinity;
    if (d < bd) best = c;
  }
  return best;
}
export const hasteFactor = (h: number) => 100 / (100 + (100 * h) / (h + 100));

export interface Check { ok: boolean; reason?: string }

/**
 * Moteur de combat déterministe. Toute modification d'état passe par cette classe,
 * qui produit une liste d'événements que le rendu met en scène.
 */
export class Battle {
  s: BattleState;
  dry = false;              // mode aperçu : pas de critique aléatoire
  private ev: BattleEvent[] = [];
  private cause: string | null = null;  // capacité à l'origine des dégâts et soins en cours

  /** Exécute `fn` en attribuant ses dégâts, soins et boucliers à `cause` (compteur de dégâts). */
  private as<T>(cause: string, fn: () => T): T {
    const prev = this.cause;
    this.cause = cause;
    try { return fn(); } finally { this.cause = prev; }
  }

  constructor(state: BattleState) { this.s = state; }

  // ───────────────────────── création ─────────────────────────
  static create(enc: EncounterDef, seed = 1, difficulty: Difficulty = 'normal', loadouts: Record<string, HeroLoadout> = {}, mythic?: MythicMods, party: string[] = Object.keys(enc.heroes)): Battle {
    const blocked: boolean[] = [];
    const braziers: Pos[] = [];
    for (let y = 0; y < enc.height; y++) for (let x = 0; x < enc.width; x++) {
      const c = enc.map[y][x];
      blocked.push(c === '#' || c === 'B');
      if (c === 'B') braziers.push({ x, y });
    }
    const s: BattleState = {
      encounterId: enc.id, width: enc.width, height: enc.height, blocked, braziers,
      units: [], zones: [], time: 0, currentId: null, momentum: 0, rng: seed >>> 0 || 1,
      outcome: 'ongoing', turn: 0, seq: 0, difficulty: mythic ? 'normal' : difficulty, mythic, downs: 0, revivesLeft: enc.revives, enemyScale: enc.enemyScale,
      turnLimit: enc.turnLimit, fleeAt: enc.fleeAt, fire: enc.fireLines?.length ? { lines: enc.fireLines, idx: 0, dmg: enc.fireDamage ?? 60 } : undefined,
    };
    const b = new Battle(s);
    const kindOf = (key: string) => loadouts[key]?.kind ?? key;
    for (const [key, pos] of heroPlacement(enc, party, kindOf)) {
      const u = b.spawn(kindOf(key), pos, key, undefined, loadouts[key] ?? defaultLoadout(key));
      if (loadouts[key]?.name) u.name = loadouts[key].name!;
    }
    const counts: Record<string, number> = {};
    for (const e of enc.enemies) {
      counts[e.kind] = (counts[e.kind] ?? 0) + 1;
      b.spawn(e.kind, e.pos, `${e.kind}-${counts[e.kind]}`);
    }
    // compagnons en dernier, pour ne pas occuper une case de départ
    for (const h of b.heroes()) if (h.kind === 'chasseur') b.spawnPet(h);
    (b.s as BattleState & { summonPoints?: Pos[] }).summonPoints = enc.summonPoints;
    return b;
  }

  spawn(kind: string, pos: Pos, id: string, nextAt?: number, loadout?: HeroLoadout): Unit {
    const t = TEMPLATES[kind];
    const f = t.team === 'enemy' ? DIFFICULTY[this.s.difficulty].enemy * this.affixScale(!!t.boss) * (this.s.enemyScale ?? 1) : loadout?.scale ?? 1;
    const scale = (v: number) => Math.round(v * f);
    const g = gearTotals(loadout?.items ?? []);
    // niveau du champion : kit limité (capacités, réactions, rangs de talents, légendaires)
    const kit = loadout?.level !== undefined && loadout.level < MAX_LEVEL ? kitAt(kind, loadout.level) : null;
    const talents = [...(loadout?.talents ?? [])].slice(0, kit ? kit.talentRanks : undefined);
    const bot = loadout?.scale ?? 1;
    const hp = scale(t.hp + g.hp);
    const u: Unit = {
      id, name: t.name, team: t.team, kind, role: t.role, pos: { ...pos },
      hp, maxHp: hp, power: scale(t.power + g.power), armor: Math.max(t.armor, g.armor), move: t.move,
      crit: Math.round(((t.crit ?? 0) + g.crit) * bot), haste: Math.round(((t.haste ?? 0) + g.haste) * bot),
      mastery: Math.round(((t.mastery ?? 0) + g.mastery) * bot), versa: Math.round(((t.versa ?? 0) + g.versa) * bot),
      speed: (t.speed ?? 1) / (t.team === 'enemy' && this.affix('ferveur') ? 1.15 : 1),
      resource: t.resource ? { kind: t.resource.kind, cur: t.resource.start, max: talents.reduce((m, id) => RESOURCE_MAX[id] ?? m, t.resource.max) } : undefined,
      abilities: kit ? kit.abilities : [...t.abilities], reactions: kit ? kit.reactions : [...(t.reactions ?? [])], cooldowns: {}, statuses: [],
      nextAt: nextAt ?? t.initiative + this.s.units.length * 0.01, armed: null, cast: null,
      state: 'alive', downedTurns: 0, intent: null,
      rupture: t.boss ? { cur: 0, max: t.ruptureMax ?? 100 } : undefined, boss: t.boss, ai: t.ai, aiState: {},
      moved: false, actions: 0, usedTier: null, momentumUsed: false, sanctioned: false, turnCount: 0,
      talents, perks: (loadout?.items ?? []).map(i => i.perk).filter((p): p is string => !!p && !(kit && !kit.legendary && PERKS[p]?.legendary)),
    };
    if (kind === 'paladin') u.statuses.push({ id: 'auraRempart', turns: 999 });
    this.s.units.push(u);
    return u;
  }

  /** Fauve du Chasseur : hors frise, à côté de son maître. */
  spawnPet(owner: Unit): Unit | undefined {
    const pos = this.freeAdjacent(owner.pos, owner.pos);
    if (!pos) return undefined;
    const f = this.spawn('fauve', pos, `${owner.id}-fauve`, Infinity);
    f.pet = true;
    f.ownerId = owner.id;
    f.maxHp = f.hp = Math.round(owner.maxHp * K.fauveHp);
    f.power = Math.round(owner.power * K.fauvePower);
    owner.petId = f.id;
    return f;
  }

  // ───────────────────────── utilitaires ─────────────────────────
  emit(e: BattleEvent) { this.ev.push(e); }
  private flush(): BattleEvent[] { const e = this.ev; this.ev = []; return e; }
  rand(): number {
    let t = (this.s.rng = (this.s.rng + 0x6d2b79f5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  unit(id: string | undefined | null): Unit | undefined { return id ? this.s.units.find(u => u.id === id) : undefined; }
  current(): Unit | undefined { return this.unit(this.s.currentId); }
  alive(team?: 'hero' | 'enemy'): Unit[] { return this.s.units.filter(u => u.state === 'alive' && (!team || u.team === team)); }
  /** Héros vivants, compagnons exclus. */
  heroes(): Unit[] { return this.s.units.filter(u => u.state === 'alive' && u.team === 'hero' && !u.pet); }
  status(u: Unit, id: StatusId) { return u.statuses.find(st => st.id === id); }
  has(u: Unit, id: StatusId) { return u.statuses.some(st => st.id === id); }
  affix(id: string): boolean { return !!this.s.mythic?.affixes.includes(id); }

  /** Renforcement des ennemis par la clé Mythique+ et ses affixes. */
  private affixScale(boss: boolean): number {
    const m = this.s.mythic;
    if (!m) return 1;
    return keyScale(m.level) * (boss ? (this.affix('tyran') ? 1.2 : 1) : (this.affix('garnison') ? 1.2 : 1));
  }

  tal(u: Unit | undefined, id: string): boolean { return !!u && u.talents.includes(id); }
  perk(u: Unit | undefined, id: string): boolean { return !!u && u.perks.includes(id); }

  /** Capacité telle que modifiée par les talents de l'unité. */
  ab(u: Unit, id: string): AbilityDef {
    const d = ABILITIES[id];
    if (!d || !u.talents.length) return d;
    const t = (x: string) => u.talents.includes(x);
    if (id === 'brise' && t('briseCrane')) return { ...d, cost: 3 };
    if (id === 'defi' && t('defiRetentissant')) return { ...d, cd: 4 };
    if (id === 'bond' && t('bondSalvateur')) return { ...d, tier: 'N' };
    if (id === 'grace' && t('gracePrompte')) return { ...d, tier: 'N' };
    if (id === 'fletrissure' && t('fletrissureContagieuse')) return { ...d, cost: 16 };
    if (id === 'egide' && t('rempartFoi')) return { ...d, cost: 25 };
    if (id === 'ruse' && t('ruseAveuglante')) return { ...d, cd: 3 };
    if (id === 'glissement' && t('pasOmbre')) return { ...d, cd: 2, tier: 'N' };
    if (id === 'tempete' && t('tempeteInstantanee')) return { ...d, cast: undefined, cost: 4 };
    if (id === 'harpon' && t('harponBarbele')) return { ...d, cd: 4 };
    if ((id === 'totemSoin' || id === 'totemEntrave') && (t('totemsDurables') || (id === 'totemEntrave' && t('entraveProfonde')))) {
      return { ...d, cd: d.cd! + (t('totemsDurables') ? 1 : 0) + (id === 'totemEntrave' && t('entraveProfonde') ? 1 : 0) };
    }
    if (id === 'chaineSoins' && t('vagueFocalisee')) return { ...d, cost: 4 };
    if (id === 'assautSauvage' && t('miseAMort')) return { ...d, cost: 4 };
    if (id === 'ronces' && t('roncesEtouffantes')) return { ...d, cd: 4 };
    if (id === 'eclosion' && t('eclosionFertile')) return { ...d, cost: 3 };
    if (id === 'bouclierLance' && t('bouclierEtourdissant')) return { ...d, cd: 3 };
    if (id === 'solSacre' && t('solRadieux')) return { ...d, area: (['square3', 'square5', 'square7'] as const)[this.auraRange(u) - 1] };
    return d;
  }

  reactionCd(u: Unit, r: ReactionDef): number | undefined {
    if (r.id === 'peauEcorce' && this.tal(u, 'ecorceFer')) return 4;
    if (r.id === 'sacrifice' && this.tal(u, 'sacrificeAbsolu')) return 5;
    return r.id === 'dissipation' && this.tal(u, 'dissipationAffutee') ? 2 : r.cd;
  }

  reactionCost(u: Unit, r: ReactionDef): number {
    return r.id === 'dissipation' && this.tal(u, 'dissipationAffutee') ? 1 : r.cost ?? 0;
  }

  isHeroTurn(): boolean { const c = this.current(); return !!c && c.team === 'hero' && this.s.outcome === 'ongoing'; }

  effectiveMove(u: Unit): number {
    if (this.has(u, 'gele')) return 0;
    if (this.has(u, 'ralenti')) return Math.max(1, u.move - 2);
    return u.move;
  }

  zonesAt(p: Pos, kind?: Zone['kind']): Zone[] {
    return this.s.zones.filter(z => (!kind || z.kind === kind) && z.cells.some(c => eq(c, p)));
  }

  zocWarrior(e: Unit, at: Pos = e.pos): Unit | undefined {
    if (e.team !== 'enemy') return undefined;
    return this.alive('hero').find(h => h.role === 'tank' && dist(h.pos, at) <= (this.has(h, 'rempart') ? 2 : 1));
  }

  isFlank(src: Unit, tgt: Unit, from: Pos = src.pos): boolean {
    if (dist(from, tgt.pos) !== 1) return false;
    const o = unitAt(this.s, opposite(from, tgt.pos));
    return !!o && o.state === 'alive' && o.team === src.team && o.id !== src.id && !o.totem;
  }

  // ───────────────────────── déroulement ─────────────────────────
  start(): BattleEvent[] {
    for (const e of this.alive('enemy')) planIntent(this, e);
    this.announceFire();
    this.advance();
    return this.flush();
  }

  private pickNext(): Unit | undefined {
    let best: Unit | undefined;
    for (const u of this.s.units) {
      if (u.state === 'dead' || u.pet) continue;
      if (!best || u.nextAt < best.nextAt - 1e-9 || (Math.abs(u.nextAt - best.nextAt) < 1e-9 && u.team === 'hero' && best.team !== 'hero')) best = u;
    }
    return best;
  }

  /** Enchaîne les tours (IA comprise) jusqu'au prochain tour de héros ou la fin du combat. */
  private advance() {
    for (let guard = 0; guard < 400 && this.s.outcome === 'ongoing'; guard++) {
      const u = this.pickNext();
      if (!u) return;
      const playable = this.startTurn(u);
      if (this.s.outcome !== 'ongoing') return;
      if (!playable) { this.finishTurn(u); continue; }
      if (u.team === 'hero') return;
      runAI(this, u);
      if (this.s.outcome !== 'ongoing') return;
      this.finishTurn(u);
    }
  }

  private startTurn(u: Unit): boolean {
    const s = this.s;
    s.time = u.nextAt; s.currentId = u.id; s.turn++; u.turnCount++;
    if (s.turnLimit && s.time / TIME_PER_TURN > s.turnLimit) {
      s.outcome = 'defeat';
      this.emit({ t: 'log', text: 'Trop tard : la limite de tours est dépassée.' });
      this.emit({ t: 'end', outcome: 'defeat' });
      return false;
    }
    u.moved = false; u.actions = 1; u.usedTier = null; u.momentumUsed = false; u.sanctioned = false; u.armed = null;
    u.aiState.moveLen = 0;
    u.aiState.turnRange = 0;
    for (const o of s.units) {
      const g = o.statuses.find(st => st.id === 'garde' && st.sourceId === u.id);
      if (g) this.removeStatus(o, 'garde');
    }
    for (const k of Object.keys(u.cooldowns)) if (u.cooldowns[k] > 0) u.cooldowns[k]--;
    this.emit({ t: 'turnStart', unitId: u.id });
    this.expireZones();

    if (u.state === 'downed') {
      u.downedTurns--;
      if (u.downedTurns <= 0) {
        u.state = 'dead';
        this.emit({ t: 'death', unitId: u.id });
        this.checkOutcome();
      }
      return false;
    }

    // dangers au sol
    for (const z of this.zonesAt(u.pos)) {
      if (z.kind === 'fire' && u.team === 'hero') this.hit(null, u, 0, { raw: z.value, noCrit: true, kind: 'fire' });
      if (z.kind === 'grele' && u.team === 'enemy') {
        this.hit(this.unit(z.ownerId) ?? null, u, 0, { raw: z.value, noCrit: true, kind: 'frost' });
        if (u.state === 'alive') this.applyChill(this.unit(z.ownerId) ?? null, u);
      }
      if (z.kind === 'ronces' && u.team === 'enemy' && u.state === 'alive') this.thorns(z, u);
      if (z.kind === 'sacre' && u.team === 'enemy' && u.state === 'alive') this.hit(this.unit(z.ownerId) ?? null, u, 0, { raw: z.value, noCrit: true, kind: 'sacre' });
      if (z.kind === 'sacre' && u.team === 'hero' && !u.totem && u.state === 'alive') {
        const owner = this.unit(z.ownerId);
        if (owner && this.tal(owner, 'solRadieux')) this.as('solSacre', () => this.heal(owner, u, K.solRadieuxSoin * owner.power));
      }
    }
    if (u.team === 'hero') for (const z of this.zonesAt(u.pos, 'sanctuaire')) {
      const owner = this.unit(z.ownerId);
      if (owner && this.tal(owner, 'sanctuaireApaisant') && u.state === 'alive') this.as('sanctuaire', () => this.heal(owner, u, K.sanctuaireSoin * owner.power));
    }
    const bleed = this.status(u, 'saignement');
    if (bleed && u.state === 'alive') this.hit(this.unit(bleed.sourceId) ?? null, u, 0, { raw: (bleed.value ?? 0) * (bleed.stacks ?? 1), noCrit: true, kind: 'bleed' });
    const grace = this.status(u, 'grace');
    if (grace && u.state === 'alive') {
      this.removeStatus(u, 'grace');
      this.as('grace', () => this.heal(this.unit(grace.sourceId) ?? u, u, grace.value ?? 0));
    }
    const rg = this.status(u, 'regen');
    if (rg && u.state === 'alive') {
      const dr = this.unit(rg.sourceId) ?? u;
      this.as('regeneration', () => this.heal(dr, u, this.regenTick(dr, u, rg)));
      rg.turns--;
      if (rg.turns <= 0) this.bloom(u, rg);
    }
    if (u.state !== 'alive' || this.s.outcome !== 'ongoing') return false;

    if (u.kind === 'paladin') this.paladinTurn(u);

    // totems du Chaman : une pulsation chacun, puis ils s'usent
    for (const tm of this.totemsOf(u)) {
      this.pulse(tm);
      tm.aiState.life = (tm.aiState.life ?? 1) - 1;
      if (tm.aiState.life <= 0) this.despawn(tm);
    }
    if (this.s.outcome !== 'ongoing') return false;

    if (u.boss) this.raidBossTurn(u);
    if (this.s.outcome !== 'ongoing') return false;
    if (u.boss && u.turnCount >= (TEMPLATES[u.kind].enrageAt ?? 18) && !this.has(u, 'enrage')) {
      this.addStatus(u, 'enrage', 999);
      this.emit({ t: 'enrage', unitId: u.id });
    }

    if (u.cast) {
      u.cast.turnsLeft--;
      u.actions = 0;
      u.usedTier = 'N';
      if (u.cast.turnsLeft <= 0) {
        const c = u.cast;
        u.cast = null;
        const d = ABILITIES[c.abilityId];
        const tgt = this.unit(c.targetId);
        const cells = d.homing && tgt && tgt.state === 'alive' ? areaCells(this.s, d.area, tgt.pos, tgt.pos) : c.cells;
        this.emit({ t: 'castResolve', unitId: u.id, abilityId: c.abilityId, cells });
        this.runEffect(u, d, tgt?.pos ?? c.cells[0] ?? u.pos, cells, 1);
      }
    }
    return u.state === 'alive';
  }

  finishTurn(u: Unit) {
    const still = !u.moved || (this.tal(u, 'espritVif') && (u.aiState.moveLen ?? 0) <= 1 && !u.aiState.blinked);
    if (u.state === 'alive' && u.resource?.kind === 'concentration' && still) this.gainResource(u, 1);
    u.aiState.blinked = 0;
    const mark = this.status(u, 'isolement');
    if (mark && u.state === 'alive') {
      this.removeStatus(u, 'isolement');
      const src = this.unit(mark.sourceId);
      if (src && src.state === 'alive') {
        this.label(u, 'Isolement !');
        for (const o of this.heroes()) if (o.id !== u.id && dist(o.pos, u.pos) <= 2) this.hit(src, o, K.isolement, { noCrit: true, kind: 'isolement' });
      }
    }
    for (const st of [...u.statuses]) {
      if (st.id === 'garde' || st.id === 'grace' || st.id === 'regen') continue;
      st.turns--;
      if (st.turns <= 0) this.removeStatus(u, st.id);
    }
    const base = u.usedTier ? TIME_COST[u.usedTier] : TIME_COST.wait;
    u.nextAt += Math.round(base * u.speed * hasteFactor(u.haste));
    if (u.team === 'enemy' && u.state === 'alive') planIntent(this, u);
  }

  private expireZones() {
    for (const z of [...this.s.zones]) {
      if (z.expiresAt <= this.s.time) {
        this.s.zones = this.s.zones.filter(o => o !== z);
        this.emit({ t: 'zoneRemove', zoneId: z.id });
        if (z.kind === 'alerte') this.eruptFire(z);
      }
    }
  }

  /** Braseros : la ligne suivante est annoncée (zone d'alerte) et jaillit un tour plus tard. */
  private announceFire() {
    const f = this.s.fire;
    if (!f || this.s.outcome !== 'ongoing') return;
    const cells = f.lines[f.idx++ % f.lines.length];
    const z: Zone = { id: `z${++this.s.seq}`, kind: 'alerte', cells: cells.map(c => ({ ...c })), expiresAt: this.s.time + TIME_PER_TURN, value: f.dmg, ownerId: 'brasero', team: 'enemy' };
    this.s.zones.push(z);
    this.emit({ t: 'zoneAdd', zone: z });
  }

  private eruptFire(z: Zone) {
    for (const u of this.s.units.filter(o => o.state === 'alive' && o.team === 'hero' && z.cells.some(c => eq(c, o.pos)))) {
      this.as('brasero', () => this.hit(null, u, 0, { raw: z.value, noCrit: true, kind: 'fire' }));
    }
    const f: Zone = { id: `z${++this.s.seq}`, kind: 'fire', cells: z.cells, expiresAt: this.s.time + TIME_PER_TURN, value: K.feuAuSol, ownerId: 'brasero', team: 'enemy' };
    this.s.zones.push(f);
    this.emit({ t: 'zoneAdd', zone: f });
    this.announceFire();
    this.checkOutcome();
  }

  checkOutcome() {
    if (this.s.outcome !== 'ongoing') return;
    // fuite du boss : tous les ennemis quittent le combat
    const boss = this.s.fleeAt ? this.alive('enemy').find(e => e.boss) : undefined;
    if (boss && boss.hp <= boss.maxHp * this.s.fleeAt!) {
      this.emit({ t: 'log', text: `${boss.name} s’enfuit !` });
      for (const e of this.alive('enemy')) { e.state = 'dead'; e.cast = null; this.emit({ t: 'despawn', unitId: e.id }); }
    }
    if (this.alive('enemy').length === 0) this.s.outcome = 'victory';
    else if (this.heroes().length === 0) this.s.outcome = 'defeat';
    if (this.s.outcome !== 'ongoing') this.emit({ t: 'end', outcome: this.s.outcome });
  }

  // ───────────────────────── commandes du joueur ─────────────────────────
  moveTargets(u: Unit) {
    if (u.moved) return new Map();
    return reachable(this.s, u, this.effectiveMove(u));
  }

  move(to: Pos): BattleEvent[] {
    const u = this.current();
    if (!u || !this.isHeroTurn() || u.moved) return [];
    const r = this.moveTargets(u).get(idx(this.s, to));
    if (!r || eq(to, u.pos)) return [];
    this.moveUnit(u, r.path);
    return this.flush();
  }

  moveUnit(u: Unit, path: Pos[]) {
    if (path.length < 2) return;
    // piège du Chasseur : l'ennemi s'arrête sur la case piégée
    let trap: Zone | undefined;
    if (u.team === 'enemy') {
      const i = path.findIndex((p, k) => k > 0 && this.zonesAt(p, 'piege').length > 0);
      if (i > 0) { trap = this.zonesAt(path[i], 'piege')[0]; path = path.slice(0, i + 1); }
    }
    u.pos = { ...path[path.length - 1] };
    u.moved = true;
    u.aiState.moveLen = (u.aiState.moveLen ?? 0) + path.length - 1;
    this.emit({ t: 'move', unitId: u.id, path });
    if (this.tal(u, 'ancrage') && u.resource?.cur) { this.gainResource(u, -2); this.label(u, 'Ancrage rompu'); }
    if (trap) this.springTrap(trap, u);
    if (u.team === 'enemy' && u.state === 'alive') {
      const z = this.s.zones.find(o => o.kind === 'ronces' && !o.cells.some(c => eq(c, path[0])) && path.slice(1).some(p => o.cells.some(c => eq(c, p))));
      if (z) this.thorns(z, u);
    }
    if (u.team === 'enemy' && u.state === 'alive') this.coverFire(u);
  }

  /** Déclenche un piège de glace sous un ennemi. */
  springTrap(z: Zone, e: Unit) {
    this.s.zones = this.s.zones.filter(o => o !== z);
    this.emit({ t: 'zoneRemove', zoneId: z.id });
    const owner = this.unit(z.ownerId);
    this.label(e, 'Piège !');
    if (e.boss) this.addRupture(owner ?? null, e, 40);
    else {
      this.removeStatus(e, 'ralenti');
      // posé pendant le tour de l'ennemi : il reste Gelé jusqu'à la fin de son prochain tour
      this.addStatus(e, 'gele', this.s.currentId === e.id ? 2 : 1);
      if (owner) this.combo(owner, 'Piégé !', 10);
    }
    if (owner && this.tal(owner, 'piegeFilet')) for (const o of this.alive('enemy')) if (o.id !== e.id && dist(o.pos, e.pos) === 1) this.applyChill(owner, o);
  }

  /** Tir de couverture : un ennemi arrive au contact d'un allié du Chasseur. */
  private coverFire(e: Unit) {
    if (!this.heroes().some(h => dist(h.pos, e.pos) === 1)) return;
    const r = REACTIONS.tirCouverture;
    const h = this.heroes().find(o => o.armed === r.id && !this.has(o, 'gele') && dist(o.pos, e.pos) <= r.range && hasLos(this.s, o.pos, e.pos));
    if (!h) return;
    h.armed = null;
    this.emit({ t: 'reaction', unitId: h.id, reactionId: r.id, targetId: e.id });
    this.as('tirCouverture', () => this.hit(h, e, K.tirVise * K.couverture));
  }

  teleport(u: Unit, to: Pos) {
    const from = { ...u.pos };
    u.pos = { ...to };
    this.emit({ t: 'teleport', unitId: u.id, from, to });
  }

  canUse(u: Unit, id: string): Check {
    const d = this.ab(u, id);
    if (!d) return { ok: false, reason: 'Inconnue' };
    if (u.actions <= 0 && !d.free) return { ok: false, reason: 'Action déjà utilisée' };
    if (id === 'ordreGarde') {
      const pet = this.unit(u.petId);
      if (!pet) return { ok: false, reason: 'Pas de Fauve' };
      if (pet.state !== 'alive') return { ok: false, reason: `Le Fauve revient dans ${pet.aiState.respawn ?? 0} tour(s)` };
    }
    if ((u.cooldowns[id] ?? 0) > 0) return { ok: false, reason: `Recharge : ${u.cooldowns[id]} tour(s)` };
    if (u.team === 'hero' && u.cast) return { ok: false, reason: 'Incantation en cours' };
    if (d.cost && u.resource && u.resource.cur < d.cost) return { ok: false, reason: 'Ressource insuffisante' };
    if (id === 'execution' && (u.resource?.cur ?? 0) < 1) return { ok: false, reason: 'Aucun point de combo' };
    if (id === 'execution' && this.tal(u, 'assassinat') && (u.resource?.cur ?? 0) < 5) return { ok: false, reason: 'Assassinat : 5 points de combo requis' };
    return { ok: true };
  }

  validTargets(u: Unit, id: string, from: Pos = u.pos): Pos[] {
    const d = this.ab(u, id);
    const s = this.s;
    const needLos = (d.los ?? true) && d.range > 1;
    const inRange = (p: Pos) => dist(from, p) <= d.range && (!needLos || hasLos(s, from, p));
    const freeAdj = (p: Pos) => DIRS.some(dir => {
      const c = { x: p.x + dir.x, y: p.y + dir.y };
      const o = unitAt(s, c);
      return !isBlocked(s, c) && (!o || o.id === u.id);
    });
    switch (d.target) {
      case 'self': return [from];
      case 'enemy': return s.units.filter(o => o.state === 'alive' && o.team !== u.team && inRange(o.pos) && (!['glissement', 'harpon'].includes(id) || freeAdj(o.pos))).map(o => o.pos);
      case 'ally': return s.units.filter(o => o.state === 'alive' && o.team === u.team && o.id !== u.id && inRange(o.pos) && (id !== 'bond' || freeAdj(o.pos))
        && (id === 'reflux' ? !!o.totem && o.ownerId === u.id : !o.totem)).map(o => o.pos);
      case 'allyOrSelf': return s.units.filter(o => o.state === 'alive' && o.team === u.team && !((id === 'ordreGarde' || DRUID_HEALS.includes(id)) && o.pet) && !o.totem
        && (id !== 'eclosion' || this.has(o, 'regen')) && (o.id === u.id ? true : inRange(o.pos))).map(o => (o.id === u.id ? from : o.pos));
      case 'downedAlly': return s.revivesLeft === 0 ? [] : s.units.filter(o => o.state === 'downed' && o.team === u.team && dist(from, o.pos) <= d.range).map(o => o.pos);
      case 'cell':
      case 'emptyCell': {
        const out: Pos[] = [];
        for (let y = 0; y < s.height; y++) for (let x = 0; x < s.width; x++) {
          const p = { x, y };
          if (isBlocked(s, p) || !inRange(p)) continue;
          if (d.target === 'emptyCell') {
            const o = unitAt(s, p);
            if (eq(p, from) || (o && o.id !== u.id)) continue;
          }
          out.push(p);
        }
        return out;
      }
    }
    return [];
  }

  isValidTarget(u: Unit, id: string, target: Pos, from: Pos = u.pos): boolean {
    return this.validTargets(u, id, from).some(p => eq(p, target));
  }

  /** Cases touchées par la capacité si elle vise `target`. */
  affectedCells(u: Unit, id: string, target: Pos, from: Pos = u.pos): Pos[] {
    const d = this.ab(u, id);
    return areaCells(this.s, d.area, target, from);
  }

  useAbility(id: string, target: Pos): BattleEvent[] {
    const u = this.current();
    if (!u || !this.isHeroTurn()) return [];
    if (!this.canUse(u, id).ok || !this.isValidTarget(u, id, target)) return [];
    this.executeAbility(u, this.ab(u, id), target);
    this.checkOutcome();
    return this.flush();
  }

  armReaction(id: string | null): boolean {
    const u = this.current();
    if (!u || !this.isHeroTurn()) return false;
    if (id === null) { u.armed = null; return true; }
    if (!u.reactions.includes(id) || this.has(u, 'gele')) return false;
    if (id === 'renaissance' && (u.aiState.renaissance || this.s.revivesLeft === 0)) return false;
    const r = REACTIONS[id];
    if ((u.cooldowns[id] ?? 0) > 0) return false;
    const cost = this.reactionCost(u, r);
    if (cost && (u.resource?.cur ?? 0) < cost) return false;
    u.armed = id;
    return true;
  }

  useMomentum(): BattleEvent[] {
    const u = this.current();
    if (!u || !this.isHeroTurn() || this.s.momentum < 100 || u.momentumUsed) return [];
    this.s.momentum = 0;
    u.momentumUsed = true;
    u.actions += 1;
    this.emit({ t: 'momentum', value: 0 });
    this.emit({ t: 'combo', unitId: u.id, label: 'ÉLAN !' });
    return this.flush();
  }

  endTurn(): BattleEvent[] {
    const u = this.current();
    if (!u || !this.isHeroTurn()) return [];
    this.finishTurn(u);
    if (u.petId) this.petTurn(u);
    if (this.s.outcome === 'ongoing') this.advance();
    return this.flush();
  }

  /** Aperçu exact d'une capacité, calculé sur une copie de l'état. */
  preview(u: Unit, id: string, target: Pos, from: Pos = u.pos): PreviewEntry[] {
    const copy = new Battle(structuredClone(this.s));
    copy.dry = true;
    const cu = copy.unit(u.id)!;
    cu.pos = { ...from };
    const d = copy.ab(cu, id);
    if (d.cast) {
      copy.payCost(cu, d);
      copy.runEffect(cu, d, target, copy.affectedCells(cu, id, target, from), copy.mageMult(cu));
    } else copy.executeAbility(cu, d, target);
    const out: PreviewEntry[] = [];
    const ev = copy.flush();
    for (const boss of this.s.units.filter(o => o.rupture && o.state === 'alive')) {
      const broke = ev.some(e => e.t === 'ruptureBreak' && e.unitId === boss.id);
      const after = copy.unit(boss.id)!.rupture!.cur;
      const delta = broke ? 0 : after - boss.rupture!.cur;
      if (broke) out.push({ unitId: boss.id, kind: 'status', amount: 0, label: 'RUPTURE !' });
      else if (delta > 0) out.push({ unitId: boss.id, kind: 'status', amount: delta, label: `Rupture +${delta}` });
    }
    for (const e of ev) {
      if (e.t === 'damage') out.push({ unitId: e.targetId, kind: 'damage', amount: e.amount + e.absorbed, crit: e.crit });
      else if (e.t === 'heal') out.push({ unitId: e.targetId, kind: 'heal', amount: e.amount });
      else if (e.t === 'shield') out.push({ unitId: e.targetId, kind: 'shield', amount: e.amount });
      else if (e.t === 'statusAdd') out.push({ unitId: e.unitId, kind: 'status', amount: 0, label: STATUS_INFO[e.status].name });
      else if (e.t === 'combo') out.push({ unitId: e.unitId, kind: 'status', amount: 0, label: e.label });
    }
    return out;
  }

  // ───────────────────────── capacités ─────────────────────────
  mageMult(u: Unit): number {
    return u.resource?.kind === 'concentration' ? 1 + u.resource.cur * (0.04 + u.mastery / 1000) : 1;
  }

  payCost(u: Unit, d: AbilityDef) {
    if (d.cost && u.resource) { u.resource.cur -= d.cost; this.emit({ t: 'resource', unitId: u.id, cur: u.resource.cur }); }
    if (d.cd) u.cooldowns[d.id] = d.cd;
  }

  executeAbility(u: Unit, d: AbilityDef, target: Pos) {
    const mult = this.mageMult(u);
    this.payCost(u, d);
    if (!d.free) {
      u.actions--;
      if (!u.usedTier || TIER_RANK[d.tier] > TIER_RANK[u.usedTier]) u.usedTier = d.tier;
    }
    const tu = unitAt(this.s, target) ?? this.s.units.find(o => o.state === 'downed' && eq(o.pos, target));
    this.emit({ t: 'ability', unitId: u.id, abilityId: d.id, target, targetId: tu?.id });
    if (d.cast) {
      const cells = d.area === 'cells' ? this.embraseCells() : areaCells(this.s, d.area, target, u.pos);
      u.cast = { abilityId: d.id, turnsLeft: d.cast, cells, targetId: tu?.id };
      this.emit({ t: 'castStart', unitId: u.id, abilityId: d.id, cells, turns: d.cast, targetId: tu?.id });
      if (d.id === 'chaineBrulante' && tu) this.addStatus(tu, 'chaine', 2, { sourceId: u.id });
      if (d.id === 'effondrement') u.aiState.collapse = 0;
      if (u.team === 'enemy') this.onCastStart(u);
      return;
    }
    this.runEffect(u, d, target, areaCells(this.s, d.area, target, u.pos), mult);
  }

  embraseCells(): Pos[] {
    const cells: Pos[] = [];
    for (const h of this.heroes()) {
      cells.push({ ...h.pos });
      const side = [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }].map(d => ({ x: h.pos.x + d.x, y: h.pos.y + d.y }))
        .find(p => inBounds(this.s, p) && !isBlocked(this.s, p) && !cells.some(c => eq(c, p)));
      if (side) cells.push(side);
    }
    return cells;
  }

  runEffect(u: Unit, d: AbilityDef, target: Pos, cells: Pos[], mult: number) {
    this.as(d.id, () => this.effect(u, d, target, cells, mult));
  }

  private effect(u: Unit, d: AbilityDef, target: Pos, cells: Pos[], mult: number) {
    const t = unitAt(this.s, target);
    const P = u.power;
    const enemiesIn = (cs: Pos[]) => this.s.units.filter(o => o.state === 'alive' && o.team !== u.team && cs.some(c => eq(c, o.pos)));
    switch (d.id) {
      // Guerrier
      case 'heurt': if (t) {
        this.hit(u, t, K.heurt, { melee: true });
        this.addStatus(t, 'affaibli', 2);
        if (this.tal(u, 'sangChaud')) this.gainResource(u, 1);
      } break;
      case 'defi': if (t) {
        this.taunt(u, t);
        if (this.tal(u, 'defiRetentissant')) for (const e of this.alive('enemy')) if (e.id !== t.id && dist(e.pos, u.pos) <= 2) this.taunt(u, e);
      } break;
      case 'brise': if (t) {
        const crane = this.tal(u, 'briseCrane');
        this.hit(u, t, K.brise * (crane ? 1.6 : 1), { melee: true });
        this.addStatus(t, 'expose', 2);
        if (crane && t.boss) this.addRupture(u, t, 20);
      } break;
      case 'bond': if (t) {
        const dest = this.freeAdjacent(t.pos, u.pos);
        if (dest) this.teleport(u, dest);
        this.addStatus(t, 'garde', 99, { sourceId: u.id });
        if (this.tal(u, 'bondSalvateur')) this.shield(u, t, K.bondBouclier * P);
      } break;
      case 'rempart':
        this.addStatus(u, 'rempart', 2);
        if (this.perk(u, 'corRempart')) for (const e of this.alive('enemy')) if (dist(e.pos, u.pos) <= 2) this.taunt(u, e);
        break;
      // Prêtre
      case 'egide': if (t) {
        const durable = this.tal(u, 'egideDurable');
        const v = K.egide * P * (1 + u.mastery / 100) * (durable ? 0.8 : 1);
        const turns = durable ? 4 : 3;
        const cap = this.tal(u, 'rempartFoi') ? 1 : 0.6;
        this.shield(u, t, v, turns, cap);
        if (this.perk(u, 'psautierAube')) for (const a of this.alive(u.team)) if (a.id !== t.id && !a.totem && dist(a.pos, t.pos) === 1) this.shield(u, a, v * 0.5, turns, cap);
      } break;
      case 'sentence': if (t) {
        this.hit(u, t, K.sentenceDmg);
        const hurt = this.alive(u.team).filter(o => !o.totem && dist(o.pos, u.pos) <= 4 && o.hp < o.maxHp)
          .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
        if (hurt) this.heal(u, hurt, K.sentenceHeal * P);
        if (this.tal(u, 'ferveur')) this.gainResource(u, 5);
      } break;
      case 'grace': if (t) this.addStatus(t, 'grace', 99, { sourceId: u.id, value: Math.round(K.grace * P * (this.tal(u, 'gracePrompte') ? 0.75 : 1)) }); break;
      case 'fletrissure': if (t) {
        this.addStatus(t, 'affaibli', 2);
        if (this.tal(u, 'fletrissureContagieuse')) for (const e of this.alive('enemy')) if (e.id !== t.id && dist(e.pos, t.pos) === 1) this.addStatus(e, 'affaibli', 2);
      } break;
      case 'sanctuaire': this.addZone('sanctuaire', cells, 200, this.tal(u, 'sanctuaireApaisant') ? K.sanctuaireReducApaisant : K.sanctuaireReduc, u); break;
      // Voleur
      case 'frappe':
      case 'entaille': if (t) {
        const flank = this.isFlank(u, t);
        const opp = this.tal(u, 'opportuniste');
        this.hit(u, t, (d.id === 'frappe' ? K.frappe : K.entaille) * (opp && !flank ? 0.75 : 1), { melee: true });
        if (d.id === 'entaille' && t.state === 'alive') {
          const b = this.status(t, 'saignement');
          this.addStatus(t, 'saignement', 3, { sourceId: u.id, value: Math.round(K.saignementParCumul * P), stacks: Math.min(3, (b?.stacks ?? 0) + 1) });
        }
        this.gainResource(u, this.tal(u, 'patience') || !flank ? 1 : opp ? 3 : 2);
      } break;
      case 'execution': if (t) {
        const cp = u.resource?.cur ?? 0;
        const bleed = this.status(t, 'saignement')?.stacks ?? 0;
        if (bleed > 0) { this.removeStatus(t, 'saignement'); this.combo(u, 'Hémorragie !', 15); }
        if (cp >= 5) this.combo(u, 'Exécution parfaite', 10);
        const assassin = this.tal(u, 'assassinat') && cp >= 5;
        const coef = (K.executionParPC * cp + K.executionParSaignement * bleed) * (1 + u.mastery / 100)
          * (assassin ? 1.4 : 1) * (this.tal(u, 'executionChaine') ? 0.85 : 1);
        this.hit(u, t, coef, { melee: true });
        if (assassin && t.boss && t.state === 'alive') this.addRupture(u, t, 25);
        if (u.resource) { u.resource.cur = 0; this.emit({ t: 'resource', unitId: u.id, cur: 0 }); }
        if (cp >= 5 && this.perk(u, 'crocSilence') && u.cooldowns.glissement) { u.cooldowns.glissement = 0; this.label(u, 'Glissement prêt'); }
        if (t.state !== 'alive' && this.tal(u, 'executionChaine')) {
          this.gainResource(u, 2);
          u.moved = false;
          this.combo(u, 'Enchaînement !', 10);
        }
      } break;
      case 'ruse': if (t) {
        this.addStatus(t, 'expose', 2);
        if (this.tal(u, 'ruseAveuglante')) this.addStatus(t, 'affaibli', 2);
      } break;
      case 'glissement': if (t) {
        const dest = this.flankCell(u, t) ?? this.freeAdjacent(t.pos, u.pos);
        if (dest) this.teleport(u, dest);
        if (this.tal(u, 'pasOmbre')) this.addStatus(u, 'esquive', 2);
      } break;
      // Mage
      case 'trait': if (t) {
        const from = { ...t.pos };
        this.hit(u, t, K.trait * mult);
        if (t.state === 'alive') this.applyChill(u, t);
        if (this.perk(u, 'coeurHiver')) {
          const o = this.alive('enemy').filter(e => e.id !== t.id && dist(e.pos, from) <= 3).sort((a, b) => dist(a.pos, from) - dist(b.pos, from))[0];
          if (o) { this.label(o, 'Rebond'); this.hit(u, o, K.trait * 0.6 * mult); if (o.state === 'alive') this.applyChill(u, o); }
        }
      } break;
      case 'onde': for (const e of enemiesIn(cells)) {
        this.hit(u, e, K.onde * mult);
        if (e.state === 'alive') this.applyChill(u, e);
      } break;
      case 'eclat': if (t) {
        const coeur = this.tal(u, 'coeurGlace');
        const bonus = coeur && (t.boss || this.has(t, 'gele')) ? 1.5 : 1;
        if (this.has(t, 'gele')) {
          this.removeStatus(t, 'gele');
          this.combo(u, 'Éclat !', 15);
          this.hit(u, t, K.eclat * mult * bonus, { forceCrit: true });
          if (!coeur) for (const e of enemiesIn(areaCells(this.s, 'cross', t.pos, t.pos))) if (e.id !== t.id) this.hit(u, e, K.eclatEclats * mult, { noCrit: true });
        } else this.hit(u, t, K.eclat * mult * bonus);
      } break;
      case 'tempete':
        for (const e of enemiesIn(cells)) { this.hit(u, e, K.tempete * mult); if (e.state === 'alive') this.applyChill(u, e); }
        this.addZone('grele', cells, 200, Math.round(K.greleTick * P), u);
        break;
      case 'transfert':
        this.teleport(u, target);
        u.moved = true; // conserve la Concentration, mais n'en gagne pas ce tour
        u.aiState.blinked = 1;
        if (this.tal(u, 'espritVif')) this.gainResource(u, 1);
        break;
      // Chaman
      case 'vagueSoins': if (t) {
        const focus = this.tal(u, 'vagueFocalisee') && t.hp < t.maxHp * 0.5;
        this.heal(u, t, K.vague * P * (focus ? 1.4 : 1) * (this.tal(u, 'grandeMaree') ? 0.8 : 1));
      } break;
      case 'totemSoin': case 'totemEntrave': this.placeTotem(u, d.id, target); break;
      case 'horion': if (t) {
        const at = { ...t.pos };
        this.hit(u, t, K.horion);
        for (const tm of this.totemsOf(u)) if (dist(tm.pos, at) <= 2) this.pulse(tm);
      } break;
      case 'chaineSoins': if (t) {
        const big = this.tal(u, 'grandeMaree');
        const done = new Set<string>();
        let cur: Unit | undefined = t;
        for (let i = 0; cur && i <= (big ? 5 : 3); i++) {
          this.heal(u, cur, K.chaine * P * (big ? 0.9 : K.chaineRebond) ** i);
          done.add(cur.id);
          const from: Pos = cur.pos;
          cur = this.alive('hero').filter(o => !o.totem && !done.has(o.id) && dist(o.pos, from) <= 2)
            .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
        }
      } break;
      case 'reflux': if (t) {
        const charged = this.tal(u, 'refluxCharge');
        this.pulse(t);
        if (!charged) this.pulse(t);
        else this.gainResource(u, 2);
        if (this.perk(u, 'conqueAbysses')) { t.aiState.life = this.tal(u, 'totemsDurables') ? 4 : K.totemVie; this.label(t, 'Marée montante'); }
        else this.despawn(t);
      } break;
      // Chasseur
      case 'tirVise': if (t) { const m = this.huntAttack(u, t, d.id); this.hit(u, t, K.tirVise * m); } break;
      case 'taillade': if (t) {
        const m = this.huntAttack(u, t, d.id);
        this.hit(u, t, K.taillade * m, { melee: true });
        if (t.state === 'alive') this.bleed(u, t);
      } break;
      case 'harpon': if (t) {
        const m = this.huntAttack(u, t, d.id);
        this.hit(u, t, K.harpon * m);
        if (this.tal(u, 'harponBarbele')) { this.gainResource(u, 1); if (t.state === 'alive') this.bleed(u, t); }
        const dest = dist(u.pos, t.pos) > 1 ? this.freeAdjacent(t.pos, u.pos) : undefined;
        if (dest) this.dash(u, dest);
      } break;
      case 'piegeGlace': {
        const max = this.tal(u, 'piegeFilet') ? 1 : 2;
        const mine = this.s.zones.filter(z => z.kind === 'piege' && z.ownerId === u.id);
        for (const z of mine.slice(0, Math.max(0, mine.length - max + 1))) {
          this.s.zones = this.s.zones.filter(o => o !== z);
          this.emit({ t: 'zoneRemove', zoneId: z.id });
        }
        this.addZone('piege', [target], 400, 0, u);
      } break;
      case 'assautSauvage': if (t) {
        const m = this.huntAttack(u, t, d.id);
        if (this.tal(u, 'tourbillon')) {
          for (const e of this.alive('enemy').filter(o => dist(o.pos, u.pos) === 1)) this.hit(u, e, K.assaut * 0.7 * m, { melee: true });
        } else {
          const bleeding = this.has(t, 'saignement');
          const mort = this.tal(u, 'miseAMort');
          if (bleeding) this.combo(u, 'Curée !', 10);
          this.hit(u, t, K.assaut * m * (bleeding ? (mort ? 2 : K.assautSaignement) : 1), { melee: true });
          if (mort && t.boss && t.state === 'alive') this.addRupture(u, t, 25);
        }
        if (this.perk(u, 'crocMeute')) this.packBite(u, t);
      } break;
      case 'ordreGarde': if (t) {
        const pet = this.unit(u.petId)!;
        const cur = this.s.units.find(o => o.statuses.some(st => st.id === 'veille' && st.sourceId === pet.id));
        if (cur) this.removeStatus(cur, 'veille');
        if (cur?.id !== t.id) this.addStatus(t, 'veille', 999, { sourceId: pet.id });
        else this.label(pet, 'Chasse !');
      } break;
      // Druide
      case 'bourgeon': if (t) this.applyRegen(u, t, this.tal(u, 'semis') ? 2 : 1); break;
      case 'seveVive': if (t) this.heal(u, t, K.seveVive * P * (this.has(t, 'regen') ? K.seveViveRegen : 1)); break;
      case 'ronces': this.addZone('ronces', cells, this.tal(u, 'roncesEtouffantes') ? 300 : 200, Math.round(K.ronces * P), u); break;
      case 'eclosion': if (t) {
        const rg = this.status(t, 'regen');
        if (!rg) break;
        this.removeStatus(t, 'regen');
        this.heal(u, t, rg.turns * this.regenTick(u, t, rg) * K.eclosion);
        if (this.tal(u, 'eclosionFertile')) this.bloom(t, rg);
      } break;
      case 'bosquet': for (const a of this.heroes()) if (cells.some(c => eq(c, a.pos))) this.applyRegen(u, a, 0); break;
      // Paladin
      case 'marteauBeni': if (t) {
        const taunted = this.has(t, 'provoque');
        const judge = this.tal(u, 'jugement');
        const dealt = this.hit(u, t, K.marteauBeni * (judge && taunted ? 1.5 : 1), { melee: true });
        if (judge && taunted && t.boss && t.state === 'alive') this.addRupture(u, t, 20);
        if (dealt > 0) this.heal(u, u, dealt * (judge ? K.marteauSoin / 2 : K.marteauSoin));
        if (taunted && this.tal(u, 'zeleCombatif')) this.gainResource(u, 1);
      } break;
      case 'bouclierLance': if (t) {
        const at = { ...t.pos };
        this.hit(u, t, K.bouclierLance);
        if (t.state === 'alive') {
          this.taunt(u, t);
          if (this.tal(u, 'bouclierEtourdissant')) this.interrupt(u, t);
        }
        const next = this.alive('enemy').filter(e => e.id !== t.id && dist(e.pos, at) <= 2)
          .sort((a, b) => Number(this.has(a, 'provoque')) - Number(this.has(b, 'provoque')) || dist(a.pos, at) - dist(b.pos, at))[0];
        if (next) {
          this.label(next, 'Rebond');
          this.hit(u, next, K.bouclierLance * K.bouclierRebond);
          if (next.state === 'alive') this.taunt(u, next);
        }
      } break;
      case 'solSacre': this.addZone('sacre', cells, 200, Math.round(K.solSacre * P * (this.tal(u, 'solRadieux') ? 0.7 : 1)), u); break;
      case 'sermentGarde': {
        const v = K.serment * P * (1 + u.mastery / 100);
        for (const a of this.alive('hero')) if (!a.totem && this.inAura(u, a)) this.shield(u, a, v, 2);
      } break;
      case 'rayonnement': this.addStatus(u, 'rayonnement', 2); break;
      case 'changerAura': {
        const ardeur = !!u.aiState.ardeur;
        // Étendard de l'aube : l'ancienne aura reste active jusqu'au début de son prochain tour
        if (this.perk(u, 'etendardAube')) u.aiState.auraPassee = ardeur ? 1 : 2;
        else this.removeStatus(u, ardeur ? 'auraArdeur' : 'auraRempart');
        this.addStatus(u, ardeur ? 'auraRempart' : 'auraArdeur', 999);
        u.aiState.ardeur = ardeur ? 0 : 1;
        this.label(u, ardeur ? 'Aura de rempart' : 'Aura d’ardeur');
      } break;
      case 'relever': {
        const dn = this.s.units.find(o => o.state === 'downed' && eq(o.pos, target));
        if (dn) {
          dn.state = 'alive'; dn.downedTurns = 0; dn.hp = Math.round(dn.maxHp * K.reviveHp);
          if (this.s.revivesLeft !== undefined) this.s.revivesLeft--;
          this.emit({ t: 'revive', unitId: dn.id, hp: dn.hp });
        }
      } break;

      // Ennemis
      case 'coup': case 'coupLourd': case 'dague': case 'frappeBoss': case 'traitCendre':
      case 'frappeGeolier': case 'marteau': case 'frappeAvatar':
        if (t) this.enemyAttack(u, d, t, K[d.id as 'coup']);
        break;
      case 'voile': if (t) this.shield(u, t, K.voile * P); break;
      case 'soinSombre': if (t && t.state === 'alive') this.heal(u, t, K.soinSombre * P); break;
      case 'bouleDeFeu': {
        const center = t && t.state === 'alive' ? t.pos : target;
        for (const h of this.heroesIn(areaCells(this.s, 'cross', center, center))) this.areaHit(u, h, d, K.bouleDeFeu);
        this.addZone('fire', [center], 200, K.feuAuSol, u);
      } break;
      case 'balayage': for (const h of this.heroesIn(cells)) this.areaHit(u, h, d, K.balayage); break;
      case 'embrasement':
        for (const h of this.heroesIn(cells)) this.areaHit(u, h, d, K.embrasement);
        this.addZone('fire', cells, 200, K.feuAuSol, u);
        break;
      case 'eruption': for (const h of this.alive('hero')) this.areaHit(u, h, d, K.eruption); break;
      // Raid
      case 'chaineBrulante': {
        if (t) this.removeStatus(t, 'chaine');
        const hs = this.heroesIn(cells).filter(h => !h.totem);
        for (const h of hs) this.areaHit(u, h, d, K.chaineBrulante / hs.length);
      } break;
      case 'marqueIsolement':
        if (t && t.team === 'hero') { this.addStatus(t, 'isolement', 2, { sourceId: u.id }); this.label(t, 'Marqué !'); }
        break;
      case 'escarbilles': for (const h of this.heroesIn(cells)) this.areaHit(u, h, d, K.escarbilles); break;
      case 'pouls': {
        const n = u.aiState.pouls = (u.aiState.pouls ?? 0) + 1;
        for (const h of this.alive('hero')) this.areaHit(u, h, d, K.pouls * (1 + K.poulsHausse * (n - 1)));
      } break;
      case 'effondrement': for (const h of this.alive('hero')) this.areaHit(u, h, d, K.effondrement); break;
    }
  }

  // ───────────────────────── Paladin : auras et Zèle ─────────────────────────
  /** Rayon de l'aura (carré, diagonales comprises) : 2, 1 avec Communion, +1 pendant Rayonnement. */
  auraRange(p: Unit): number {
    return (this.tal(p, 'communion') ? 1 : 2) + (this.has(p, 'rayonnement') ? 1 : 0);
  }

  inAura(p: Unit, a: Unit): boolean { return cheb(p.pos, a.pos) <= this.auraRange(p); }

  /** Effet de l'aura du Paladin le plus fort qui couvre `a` (0 si aucun). */
  auraOn(a: Unit, kind: 'auraRempart' | 'auraArdeur'): number {
    if (a.team !== 'hero' || a.totem) return 0;
    let best = 0;
    for (const p of this.s.units) {
      if (p.kind !== 'paladin' || p.state !== 'alive' || !this.has(p, kind) || !this.inAura(p, a)) continue;
      best = Math.max(best, K.aura * (1 + p.mastery / 100) * (this.has(p, 'rayonnement') ? K.auraRayonnement : 1));
    }
    return best;
  }

  /** Début du tour du Paladin : son aura (perdue s'il est tombé) et le Zèle des alliés qui l'entourent. */
  private paladinTurn(u: Unit) {
    if (u.aiState.auraPassee) {
      this.removeStatus(u, u.aiState.auraPassee === 1 ? 'auraArdeur' : 'auraRempart');
      u.aiState.auraPassee = 0;
    }
    if (!this.has(u, 'auraRempart') && !this.has(u, 'auraArdeur')) this.addStatus(u, u.aiState.ardeur ? 'auraArdeur' : 'auraRempart', 999);
    const cap = this.tal(u, 'communion') ? 3 : this.tal(u, 'zeleCombatif') ? 1 : 2;
    const n = this.heroes().filter(a => a.id !== u.id && this.inAura(u, a)).length;
    if (n) this.gainResource(u, Math.min(cap, n));
  }

  /** Totems vivants d'un Chaman. */
  totemsOf(u: Unit): Unit[] { return this.s.units.filter(o => o.totem && o.ownerId === u.id && o.state === 'alive'); }

  /** Pose un totem (un seul de chaque type : l'ancien disparaît). */
  placeTotem(owner: Unit, kind: string, pos: Pos): Unit {
    for (const old of this.totemsOf(owner)) if (old.kind === kind) this.despawn(old);
    const tm = this.spawn(kind, pos, `${owner.id}-${kind}-${++this.s.seq}`, Infinity);
    tm.pet = true;
    tm.totem = true;
    tm.ownerId = owner.id;
    tm.maxHp = tm.hp = Math.round(owner.maxHp * K.totemHp);
    tm.aiState.life = this.tal(owner, 'totemsDurables') ? 4 : K.totemVie;
    this.emit({ t: 'summon', unitId: tm.id });
    return tm;
  }

  despawn(u: Unit) {
    if (u.state === 'dead') return;
    u.state = 'dead';
    u.statuses = [];
    this.emit({ t: 'despawn', unitId: u.id });
  }

  /** Pulsation d'un totem : soin ou Ralenti autour de lui, +1 Flux pour le Chaman. */
  pulse(tm: Unit) {
    const owner = this.unit(tm.ownerId);
    if (!owner || tm.state !== 'alive') return;
    this.emit({ t: 'pulse', unitId: tm.id });
    const m = 1 + owner.mastery / 100;
    this.as('pulsation', () => {
      if (tm.kind === 'totemSoin') {
        const v = K.pulseSoin * owner.power * m * (this.tal(owner, 'totemPierre') ? 0.7 : 1);
        for (const a of this.alive('hero')) if (!a.totem && cheb(a.pos, tm.pos) <= 1) this.heal(owner, a, v);
      } else {
        const r = this.tal(owner, 'entraveProfonde') ? 2 : 1;
        for (const e of this.alive('enemy')) if (cheb(e.pos, tm.pos) <= r) this.applyChill(owner, e);
      }
    });
    this.gainResource(owner, 1);
  }

  /** Régénération du Druide (`seed` : nombre d'alliés sur lesquels elle sautera à la floraison). */
  applyRegen(dr: Unit, t: Unit, seed: number) {
    const turns = this.tal(dr, 'croissanceRapide') ? 2 : K.regenTours;
    this.addStatus(t, 'regen', turns, { sourceId: dr.id, value: Math.round(K.regen * dr.power * (this.tal(dr, 'semis') ? 0.8 : 1)) });
    const st = this.status(t, 'regen');
    if (st) { st.turns = turns; st.seed = Math.max(st.seed ?? 0, seed); }
  }

  /** Soin d'un tour de Régénération (Maîtrise : plus fort sous 50 % de PV). */
  regenTick(dr: Unit, t: Unit, st: Status): number {
    return (st.value ?? 0) * (t.hp < t.maxHp * 0.5 ? 1 + dr.mastery / 100 : 1);
  }

  /** Floraison : +1 Sève ; la Régénération du Bourgeon saute (ou re-soigne, avec Floraison concentrée). */
  bloom(t: Unit, st: Status) {
    this.removeStatus(t, 'regen');
    const dr = this.unit(st.sourceId);
    if (!dr) return;
    this.label(t, 'Floraison');
    this.gainResource(dr, 1);
    if (this.perk(dr, 'graineEpine')) for (const e of this.alive('enemy')) if (cheb(e.pos, t.pos) <= 1) this.applyChill(dr, e);
    if (!st.seed) return;
    if (this.tal(dr, 'floraisonConcentree')) {
      if (t.state === 'alive') this.as('floraison', () => this.heal(dr, t, 2 * this.regenTick(dr, t, st)));
      return;
    }
    const next = this.heroes().filter(o => o.id !== t.id && !this.has(o, 'regen') && cheb(o.pos, t.pos) <= 1)
      .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp).slice(0, st.seed);
    for (const o of next) this.applyRegen(dr, o, 0);
  }

  /** Ronces : petits dégâts et Ralenti à l'ennemi qui y entre ou y commence son tour. */
  thorns(z: Zone, e: Unit) {
    const owner = this.unit(z.ownerId) ?? null;
    this.hit(owner, e, 0, { raw: z.value, noCrit: true, kind: 'thorns' });
    if (e.state === 'alive') this.applyChill(owner, e);
  }

  /** Attaque du Chasseur : Traque sur changement de portée, bonus de Maîtrise. Renvoie le multiplicateur de dégâts. */
  huntAttack(u: Unit, t: Unit, abilityId: string): number {
    const range = HUNT_RANGE[abilityId];
    const last = u.aiState.lastRange ?? 0;
    u.lastTargetId = t.id;
    u.aiState.lastRange = range;
    u.aiState.turnRange = range;
    if (last && last !== range) {
      this.gainResource(u, this.tal(u, 'rythmeEffrene') ? 2 : 1);
      this.label(u, 'Changement de portée');
      return 1 + u.mastery / 100;
    }
    if (last === range && this.tal(u, 'rythmeEffrene') && u.resource?.cur) {
      u.resource.cur = 0;
      this.emit({ t: 'resource', unitId: u.id, cur: 0 });
      this.label(u, 'Rythme brisé');
    }
    return 1;
  }

  /** Ajoute un cumul de Saignement (×3 au maximum). */
  bleed(src: Unit, t: Unit) {
    const b = this.status(t, 'saignement');
    this.addStatus(t, 'saignement', 3, { sourceId: src.id, value: Math.round(K.saignementParCumul * src.power), stacks: Math.min(3, (b?.stacks ?? 0) + 1) });
  }

  /** Déplacement forcé en ligne droite (Harpon, Bond arrière) : ne consomme pas le déplacement. */
  dash(u: Unit, to: Pos) {
    const path = [{ ...u.pos }, { ...to }];
    u.pos = { ...to };
    this.emit({ t: 'move', unitId: u.id, path });
  }

  /** Croc de la meute : le Fauve bondit au contact de la cible de l'Assaut sauvage et la mord. */
  private packBite(owner: Unit, t: Unit) {
    const pet = this.unit(owner.petId);
    if (!pet || pet.state !== 'alive' || t.state !== 'alive') return;
    if (dist(pet.pos, t.pos) > 1) {
      const dest = this.freeAdjacent(t.pos, pet.pos);
      if (!dest) return;
      this.dash(pet, dest);
    }
    this.emit({ t: 'ability', unitId: pet.id, abilityId: 'morsure', target: { ...t.pos }, targetId: t.id });
    this.as('morsure', () => this.hit(pet, t, K.morsure * (this.tal(owner, 'fauveGardien') ? 0.7 : 1), { melee: true }));
  }

  /** Tour du Fauve, juste après celui de son maître (ou retour s'il est tombé). */
  private petTurn(owner: Unit) {
    const pet = this.unit(owner.petId);
    if (!pet || owner.state !== 'alive') return;
    if (pet.state === 'dead') {
      pet.aiState.respawn = (pet.aiState.respawn ?? K.fauveRetour) - 1;
      if (pet.aiState.respawn > 0) return;
      const pos = this.freeAdjacent(owner.pos, owner.pos);
      if (!pos) return;
      pet.state = 'alive'; pet.hp = pet.maxHp; pet.pos = { ...pos }; pet.statuses = []; pet.aiState.respawn = 0;
      this.emit({ t: 'respawn', unitId: pet.id, pos, hp: pet.hp });
      return;
    }
    for (const st of [...pet.statuses]) { st.turns--; if (st.turns <= 0) this.removeStatus(pet, st.id); }
    const ward = this.s.units.find(o => o.state === 'alive' && o.statuses.some(st => st.id === 'veille' && st.sourceId === pet.id));
    let target: Unit | undefined;
    if (ward) {
      target = this.alive('enemy').filter(e => dist(e.pos, ward.pos) <= 2)
        .sort((a, b) => Number(b.intent?.targetId === ward.id) - Number(a.intent?.targetId === ward.id) || dist(a.pos, pet.pos) - dist(b.pos, pet.pos))[0];
    } else {
      const last = this.unit(owner.lastTargetId);
      target = last?.state === 'alive' ? last : this.alive('enemy').sort((a, b) => dist(a.pos, owner.pos) - dist(b.pos, owner.pos))[0];
    }
    // déplacement : au contact de la cible, sinon auprès de l'allié gardé
    const mv = this.effectiveMove(pet);
    if (mv > 0) {
      const reach = [...reachable(this.s, pet, mv, p => this.zonesAt(p, 'fire').length > 0).values()];
      const goal = target ?? ward;
      if (goal && dist(pet.pos, goal.pos) > 1) {
        const near = (p: Pos) => (target ? dist(p, target.pos) : 0) + (ward ? dist(p, ward.pos) * (target ? 0.5 : 1) : 0);
        const best = reach.filter(r => !ward || dist(r.pos, ward.pos) <= 1 || !target || dist(r.pos, target.pos) === 1)
          .sort((a, b) => near(a.pos) - near(b.pos) || a.path.length - b.path.length)[0];
        if (best && !eq(best.pos, pet.pos)) this.moveUnit(pet, best.path);
      }
    }
    if (!target || target.state !== 'alive' || dist(pet.pos, target.pos) !== 1) return;
    this.emit({ t: 'ability', unitId: pet.id, abilityId: 'morsure', target: { ...target.pos }, targetId: target.id });
    this.as('morsure', () => this.hit(pet, target!, K.morsure * (this.tal(owner, 'fauveGardien') ? 0.7 : 1), { melee: true }));
    // la morsure qui suit un tir du Chasseur compte comme un changement de portée
    if (owner.aiState.turnRange === 2) { this.gainResource(owner, 1); this.label(owner, 'Traque'); }
    this.checkOutcome();
  }

  taunt(src: Unit, e: Unit) {
    this.addStatus(e, 'provoque', 2, { sourceId: src.id });
    planIntent(this, e);
  }

  /** Repousse une unité d'une case à l'opposé de `from`, si la case est libre. */
  push(e: Unit, from: Pos) {
    const step = { x: Math.sign(e.pos.x - from.x), y: Math.sign(e.pos.y - from.y) };
    const to = { x: e.pos.x + step.x, y: e.pos.y + step.y };
    if (!inBounds(this.s, to) || isBlocked(this.s, to) || unitAt(this.s, to)) return;
    const path = [{ ...e.pos }, to];
    e.pos = { ...to };
    this.emit({ t: 'move', unitId: e.id, path });
  }

  /** Texte flottant sans effet de jeu. */
  label(u: Unit, text: string) { this.emit({ t: 'combo', unitId: u.id, label: text }); }

  private heroesIn(cells: Pos[]) { return this.alive('hero').filter(h => cells.some(c => eq(c, h.pos))); }

  freeAdjacent(p: Pos, near: Pos): Pos | undefined {
    return DIRS.map(d => ({ x: p.x + d.x, y: p.y + d.y }))
      .filter(c => !isBlocked(this.s, c) && !unitAt(this.s, c))
      .sort((a, b) => dist(a, near) - dist(b, near))[0];
  }

  /** Case adjacente à la cible, à l'opposé d'un allié déjà au contact. */
  flankCell(u: Unit, t: Unit): Pos | undefined {
    for (const a of this.alive(u.team)) {
      if (a.id === u.id || a.totem || dist(a.pos, t.pos) !== 1) continue;
      const c = opposite(a.pos, t.pos);
      const occ = unitAt(this.s, c);
      if (!isBlocked(this.s, c) && (!occ || occ.id === u.id)) return c;
    }
    return undefined;
  }

  // ───────────────────────── ennemis : attaques et réactions ─────────────────────────
  enemyAttack(u: Unit, d: AbilityDef, target: Unit, coef: number) {
    const w = this.zocWarrior(u);
    if (w && w.id !== target.id) this.sanction(u, w);
    if (u.state !== 'alive') return;
    const final = this.resolveAttack(u, target, d);
    if (!final) return;
    this.hit(u, final, coef, { melee: d.melee });
    if (d.melee && final.armed === 'bondArriere' && final.state === 'alive' && u.state === 'alive' && !this.has(final, 'gele')) this.leapBack(final, u);
  }

  /** Bond arrière : recule de 2 cases à l'opposé de l'attaquant, qui est Ralenti. */
  private leapBack(h: Unit, from: Unit) {
    h.armed = null;
    this.emit({ t: 'reaction', unitId: h.id, reactionId: 'bondArriere', targetId: from.id });
    let p = h.pos;
    for (let i = 0; i < 2; i++) {
      const next = DIRS.map(dd => ({ x: p.x + dd.x, y: p.y + dd.y }))
        .filter(c => inBounds(this.s, c) && !isBlocked(this.s, c) && !unitAt(this.s, c) && dist(c, from.pos) > dist(p, from.pos))
        .sort((a, b) => dist(b, from.pos) - dist(a, from.pos))[0];
      if (!next) break;
      p = next;
    }
    if (!eq(p, h.pos)) this.dash(h, p);
    this.applyChill(h, from);
  }

  areaHit(u: Unit, h: Unit, d: AbilityDef, coef: number) {
    this.defensiveReactions(h, d);
    this.hit(u, h, coef, { noCrit: true });
  }

  sanction(e: Unit, w: Unit) {
    if (e.sanctioned) return;
    e.sanctioned = true;
    this.emit({ t: 'sanction', unitId: w.id, targetId: e.id });
    this.as('sanction', () => this.hit(w, e, K.sanctionZoC * (1 + w.mastery / 100), { noCrit: true, kind: 'sanction' }));
  }

  private resolveAttack(src: Unit, target: Unit, d: AbilityDef): Unit | null {
    if (target.team !== 'hero') return target;
    const w = this.alive('hero').find(h => h.armed === 'interposition' && h.id !== target.id && !this.has(h, 'gele') && dist(h.pos, target.pos) <= 1);
    if (w) {
      w.armed = null;
      this.emit({ t: 'reaction', unitId: w.id, reactionId: 'interposition', targetId: target.id });
      target = w;
    }
    if (target.armed === 'derobade' && d.melee) {
      target.armed = null;
      this.emit({ t: 'reaction', unitId: target.id, reactionId: 'derobade' });
      this.emit({ t: 'dodge', unitId: target.id });
      return null;
    }
    if (d.melee && this.has(target, 'esquive')) {
      this.removeStatus(target, 'esquive');
      this.emit({ t: 'dodge', unitId: target.id });
      return null;
    }
    this.defensiveReactions(target, d);
    void src;
    return target;
  }

  private defensiveReactions(target: Unit, d: AbilityDef) {
    const r = REACTIONS.peauEcorce;
    const dr = target.pet ? undefined : this.alive('hero').find(h => h.armed === r.id && !this.has(h, 'gele') && dist(h.pos, target.pos) <= r.range);
    if (dr) {
      dr.armed = null;
      dr.cooldowns[r.id] = this.reactionCd(dr, r)!;
      this.emit({ t: 'reaction', unitId: dr.id, reactionId: r.id, targetId: target.id });
      this.addStatus(target, 'ecorce', 1, { sourceId: dr.id, value: this.tal(dr, 'ecorceFer') ? 0.5 : K.ecorce });
    }
    const mage = target.armed === 'carapace' ? target
      : this.alive('hero').find(h => h.armed === 'carapace' && this.tal(h, 'carapacePartagee') && dist(h.pos, target.pos) <= 3);
    if (mage) {
      mage.armed = null;
      this.emit({ t: 'reaction', unitId: mage.id, reactionId: 'carapace', targetId: target.id });
      this.as('carapace', () => this.shield(mage, target, K.carapace * mage.power * (this.tal(mage, 'carapacePartagee') ? 0.7 : 1)));
    }
    if (d.telegraphed && !target.totem) {
      const r = REACTIONS.sacrifice;
      const pal = this.heroes().find(h => h.armed === r.id && h.id !== target.id && !this.has(h, 'gele') && this.inAura(h, target));
      if (pal) {
        pal.armed = null;
        pal.cooldowns[r.id] = this.reactionCd(pal, r)!;
        this.emit({ t: 'reaction', unitId: pal.id, reactionId: r.id, targetId: target.id });
        this.addStatus(target, 'sacrifice', 1, { sourceId: pal.id, value: this.tal(pal, 'sacrificeAbsolu') ? 1 : K.sacrifice });
      }
    }
    if (d.telegraphed) {
      const p = this.alive('hero').find(h => h.armed === 'egideReflexe' && dist(h.pos, target.pos) <= REACTIONS.egideReflexe.range && (h.resource?.cur ?? 0) >= 10);
      if (p) {
        p.armed = null;
        p.resource!.cur -= 10;
        this.emit({ t: 'resource', unitId: p.id, cur: p.resource!.cur });
        this.emit({ t: 'reaction', unitId: p.id, reactionId: 'egideReflexe', targetId: target.id });
        this.as('egideReflexe', () => this.shield(p, target, K.egideReflexe * p.power * (1 + p.mastery / 100)));
      }
    }
  }

  private onCastStart(caster: Unit) {
    const choke = this.zonesAt(caster.pos, 'ronces').map(z => this.unit(z.ownerId)).find(o => this.tal(o, 'roncesEtouffantes'));
    if (choke) { this.label(caster, 'Étouffé'); this.interrupt(choke, caster); return; }
    for (const h of this.alive('hero')) {
      if (!h.armed || !INTERRUPTS.includes(h.armed) || this.has(h, 'gele')) continue;
      const r = REACTIONS[h.armed];
      if (dist(h.pos, caster.pos) > r.range) continue;
      if (r.range > 1 && !hasLos(this.s, h.pos, caster.pos)) continue;
      h.armed = null;
      if ((h.resource?.cur ?? 0) < this.reactionCost(h, r)) continue;
      const cd = this.reactionCd(h, r);
      if (cd) h.cooldowns[r.id] = cd;
      const cost = this.reactionCost(h, r);
      if (cost && r.id === 'dissipation') this.gainResource(h, -cost);
      this.emit({ t: 'reaction', unitId: h.id, reactionId: r.id, targetId: caster.id });
      if (r.id === 'coupSec') this.as('coupSec', () => this.hit(h, caster, K.coupSec, { noCrit: true }));
      if (caster.state !== 'alive') return;
      this.interrupt(h, caster);
      return;
    }
  }

  interrupt(src: Unit, caster: Unit) {
    if (caster.boss) { this.addRupture(src, caster, 40); return; }
    if (!caster.cast) return;
    caster.cast = null;
    caster.nextAt += 40;
    this.emit({ t: 'interrupt', unitId: src.id, targetId: caster.id });
    this.emit({ t: 'castCancel', unitId: caster.id });
    this.combo(src, 'Interruption !', 20);
  }

  addRupture(src: Unit | null, boss: Unit, amount: number) {
    if (!boss.rupture || boss.state !== 'alive') return;
    boss.rupture.cur = Math.min(boss.rupture.max, boss.rupture.cur + amount);
    this.emit({ t: 'rupture', unitId: boss.id, cur: boss.rupture.cur, max: boss.rupture.max });
    if (boss.rupture.cur >= boss.rupture.max) {
      boss.rupture.cur = 0;
      this.emit({ t: 'ruptureBreak', unitId: boss.id });
      this.addStatus(boss, 'vulnerable', 1);
      if (boss.cast) { boss.cast = null; this.emit({ t: 'castCancel', unitId: boss.id }); }
      if (src) this.combo(src, 'RUPTURE !', 25);
      this.emit({ t: 'rupture', unitId: boss.id, cur: 0, max: boss.rupture.max });
      planIntent(this, boss);
    }
  }

  applyChill(src: Unit | null, t: Unit) {
    if (t.boss) { this.addRupture(src, t, 20); return; }
    if (this.has(t, 'gele')) return;
    if (this.has(t, 'ralenti')) {
      this.removeStatus(t, 'ralenti');
      this.addStatus(t, 'gele', 1);
      if (src) this.combo(src, 'Gelé !', 10);
    } else this.addStatus(t, 'ralenti', 2);
  }

  // ───────────────────────── dégâts, soins, états ─────────────────────────
  computeDamage(src: Unit | null, tgt: Unit, base: number, crit: boolean): number {
    let d = base;
    if (src) {
      d *= 1 + src.versa / 200;
      if (this.has(src, 'affaibli')) d *= 0.7;
      if (this.has(src, 'enrage')) d *= 1.5;
      const at = this.status(src, 'attise');
      if (at) d *= 1 + K.attise * (at.stacks ?? 1);
      if (crit) d *= 1.5 + src.crit / 100;
      d *= 1 + this.auraOn(src, 'auraArdeur');
    }
    if (this.has(tgt, 'vulnerable')) d *= 1.5;
    const ec = this.status(tgt, 'ecorce');
    if (ec) d *= 1 - (ec.value ?? K.ecorce);
    if (this.has(tgt, 'rempart')) d *= this.tal(tgt, 'rempartVengeur') ? 0.7 : 0.5;
    if (this.has(tgt, 'rayonnement')) d *= 1 - K.rayonnementReduc;
    if (tgt.team === 'hero') {
      d *= 1 - this.auraOn(tgt, 'auraRempart');
      const sanct = Math.max(0, ...this.zonesAt(tgt.pos, 'sanctuaire').map(z => z.value));
      d *= 1 - sanct;
      if (!tgt.totem && this.s.units.some(o => o.kind === 'totemSoin' && o.state === 'alive' && cheb(o.pos, tgt.pos) <= 1 && this.tal(this.unit(o.ownerId), 'totemPierre'))) d *= 1 - K.pierre;
    }
    d *= 1 - tgt.armor;
    d *= 1 - tgt.versa / 400;
    return Math.max(1, Math.round(d));
  }

  hit(src: Unit | null, tgt: Unit, coef: number, o: { melee?: boolean; forceCrit?: boolean; noCrit?: boolean; raw?: number; kind?: string } = {}): number {
    if (tgt.state !== 'alive') return 0;
    // Garde : le Guerrier prend le coup
    const g = this.status(tgt, 'garde');
    const guard = g && this.unit(g.sourceId);
    if (guard && guard.state === 'alive' && src && src.team !== tgt.team) {
      this.emit({ t: 'reaction', unitId: guard.id, reactionId: 'garde', targetId: tgt.id });
      tgt = guard;
    }
    // Sacrifice : le Paladin encaisse une part du coup annoncé
    const sac = src && src.team !== tgt.team ? this.status(tgt, 'sacrifice') : undefined;
    if (sac) {
      this.removeStatus(tgt, 'sacrifice');
      const pal = this.unit(sac.sourceId);
      const share = sac.value ?? K.sacrifice;
      if (pal && pal.state === 'alive' && pal.id !== tgt.id) {
        this.as('sacrifice', () => this.hit(src, pal, coef * share, { ...o, raw: o.raw !== undefined ? o.raw * share : undefined }));
        if (share >= 1) return 0;
        coef *= 1 - share;
        if (o.raw !== undefined) o = { ...o, raw: o.raw * (1 - share) };
      }
    }
    // Fauve gardien : le Fauve au contact encaisse la moitié des dégâts de l'allié qu'il garde
    const veil = src && src.team !== tgt.team ? this.status(tgt, 'veille') : undefined;
    const pet = veil && this.unit(veil.sourceId);
    if (pet && pet.state === 'alive' && pet.id !== tgt.id && dist(pet.pos, tgt.pos) === 1 && this.tal(this.unit(pet.ownerId), 'fauveGardien')) {
      this.hit(src, pet, coef * 0.5, { ...o, raw: o.raw !== undefined ? o.raw * 0.5 : undefined });
      coef *= 0.5;
      if (o.raw !== undefined) o = { ...o, raw: o.raw * 0.5 };
    }
    let crit = !!o.forceCrit;
    if (!crit && !o.noCrit && src) {
      if (this.has(tgt, 'expose')) {
        crit = true;
        this.removeStatus(tgt, 'expose');
        if (src.team === 'hero') this.combo(src, 'Exposé !', 15);
      } else if (o.melee && this.isFlank(src, tgt)) {
        crit = true;
        if (src.team === 'hero') this.combo(src, 'Flanc !', 5);
      } else if (!this.dry && src.crit > 0 && this.rand() < src.crit / 400) crit = true;
    }
    const base = o.raw ?? coef * (src?.power ?? 0);
    let amount = this.computeDamage(o.raw !== undefined ? null : src, tgt, base, crit);
    if (o.raw !== undefined) amount = Math.max(1, Math.round(o.raw * (1 - tgt.armor * 0.5)));
    let absorbed = 0;
    const sh = this.status(tgt, 'protege');
    if (sh && (sh.value ?? 0) > 0) {
      absorbed = Math.min(sh.value!, amount);
      sh.value! -= absorbed;
      amount -= absorbed;
      if (sh.value! <= 0) this.removeStatus(tgt, 'protege');
      // le Prêtre récupère de la Mana selon les dégâts absorbés par ses boucliers
      const owner = this.unit(sh.sourceId);
      if (owner && owner.resource?.kind === 'mana' && owner.state === 'alive' && absorbed > 0 && !this.tal(owner, 'ferveur')) {
        const ratio = this.tal(owner, 'egideDurable') ? 6 : K.degatsParMana;
        const pool = (owner.aiState.manaFrac ?? 0) + absorbed;
        const gain = Math.floor(pool / ratio);
        owner.aiState.manaFrac = pool - gain * ratio;
        if (gain) this.gainResource(owner, gain);
      }
    }
    if (src && src.team !== tgt.team) this.removeStatus(tgt, 'ecorce');
    tgt.hp = Math.max(0, tgt.hp - amount);
    const ab = o.kind ? KIND_CAUSE[o.kind] ?? o.kind : this.cause ?? undefined;
    this.emit({ t: 'damage', sourceId: src?.id ?? null, targetId: tgt.id, amount, absorbed, crit, hp: tgt.hp, kind: o.kind, ab, absorbedBy: absorbed ? sh?.sourceId : undefined });
    if (tgt.resource?.kind === 'rage' && src && src.team !== tgt.team && (o.melee || !this.tal(tgt, 'colereContenue'))) this.gainResource(tgt, 1);
    if (tgt.hp <= 0) this.onZero(tgt);
    else {
      if (tgt.kind === 'gardienne' && !tgt.aiState.summoned && tgt.hp <= tgt.maxHp / 2) this.summonAdds(tgt);
      if (tgt.kind === 'avatar') {
        const due = COLLAPSE_AT.filter(f => tgt.hp <= tgt.maxHp * f).length;
        if (due > (tgt.aiState.collapses ?? 0)) {
          tgt.aiState.collapses = due;
          tgt.aiState.collapse = 1;
          if (!tgt.cast) planIntent(this, tgt);
        }
      }
      if (tgt.team === 'hero' && !tgt.pet && tgt.hp < tgt.maxHp * 0.3) {
        this.lowHpReaction(tgt);
        if (this.perk(tgt, 'coeurBraise') && !tgt.aiState.braise && tgt.state === 'alive') {
          tgt.aiState.braise = 1;
          this.label(tgt, 'Cœur de braise');
          this.as('coeurBraise', () => this.shield(tgt, tgt, 0.8 * tgt.power));
        }
      }
    }
    // effets déclenchés par le coup
    if (crit && src && src.team !== tgt.team && this.perk(src, 'braiseVorace') && tgt.state === 'alive') {
      const b = this.status(tgt, 'saignement');
      this.addStatus(tgt, 'saignement', 3, { sourceId: src.id, value: b?.value ?? Math.round(K.saignementParCumul * src.power), stacks: Math.min(3, (b?.stacks ?? 0) + 1) });
    }
    if (src && src.state === 'alive' && tgt.state === 'alive' && src.team !== tgt.team && o.kind !== 'riposte'
      && this.has(tgt, 'rempart') && this.tal(tgt, 'rempartVengeur') && dist(src.pos, tgt.pos) === 1) {
      this.hit(tgt, src, K.riposte, { noCrit: true, kind: 'riposte' });
    }
    return amount;
  }

  private lowHpReaction(t: Unit) {
    const sh = this.alive('hero').find(h => h.armed === 'totemSalvateur' && dist(h.pos, t.pos) <= REACTIONS.totemSalvateur.range);
    if (sh) {
      const pos = this.freeAdjacent(t.pos, t.pos);
      if (pos) {
        sh.armed = null;
        sh.cooldowns.totemSalvateur = REACTIONS.totemSalvateur.cd!;
        this.emit({ t: 'reaction', unitId: sh.id, reactionId: 'totemSalvateur', targetId: t.id });
        this.placeTotem(sh, 'totemSoin', pos);
      }
    }
    const p = this.alive('hero').find(h => h.armed === 'soinUrgence' && dist(h.pos, t.pos) <= 4 && (h.resource?.cur ?? 0) >= 10);
    if (!p) return;
    p.armed = null;
    p.resource!.cur -= 10;
    this.emit({ t: 'resource', unitId: p.id, cur: p.resource!.cur });
    this.emit({ t: 'reaction', unitId: p.id, reactionId: 'soinUrgence', targetId: t.id });
    this.as('soinUrgence', () => this.heal(p, t, K.soinUrgence * p.power));
  }

  private onZero(u: Unit) {
    u.cast = null;
    u.armed = null;
    if (u.totem) {
      u.state = 'dead';
      u.statuses = [];
      this.emit({ t: 'death', unitId: u.id });
    } else if (u.pet) {
      u.state = 'dead';
      u.statuses = [];
      u.aiState.respawn = K.fauveRetour;
      for (const o of this.s.units) if (o.statuses.some(st => st.id === 'veille' && st.sourceId === u.id)) this.removeStatus(o, 'veille');
      this.emit({ t: 'death', unitId: u.id });
    } else if (u.team === 'hero') {
      u.state = 'downed';
      u.downedTurns = 2;
      this.s.downs++;
      for (const st of [...u.statuses]) this.removeStatus(u, st.id);
      this.emit({ t: 'downed', unitId: u.id });
      this.rebirth(u);
    } else {
      u.state = 'dead';
      u.statuses = [];
      this.emit({ t: 'death', unitId: u.id });
      this.onEnemyDeath(u);
    }
    for (const e of this.alive('enemy')) if (e.intent?.targetId === u.id && !e.cast) planIntent(this, e);
    this.checkOutcome();
  }

  /** Renaissance du Druide : relève aussitôt un allié qui tombe (une fois par combat). */
  private rebirth(u: Unit) {
    const r = REACTIONS.renaissance;
    const dr = this.heroes().find(h => h.armed === r.id && h.id !== u.id && !h.aiState.renaissance && !this.has(h, 'gele') && dist(h.pos, u.pos) <= r.range);
    if (!dr || this.s.revivesLeft === 0) return;
    if (this.s.revivesLeft !== undefined) this.s.revivesLeft--;
    dr.armed = null;
    dr.aiState.renaissance = 1;
    this.emit({ t: 'reaction', unitId: dr.id, reactionId: r.id, targetId: u.id });
    u.state = 'alive'; u.downedTurns = 0; u.hp = Math.round(u.maxHp * K.reviveHp);
    this.s.downs--;
    this.emit({ t: 'revive', unitId: u.id, hp: u.hp });
  }

  /** Affixes déclenchés par la mort d'un ennemi. */
  private onEnemyDeath(u: Unit) {
    if (u.boss) for (const o of this.alive('enemy')) if (o.kind === 'soufflet') this.despawn(o);
    if (this.affix('exaltation')) {
      for (const e of this.alive('enemy')) {
        if (dist(e.pos, u.pos) > 3) continue;
        e.power = Math.round(e.power * 1.15);
        const st = this.status(e, 'exalte');
        this.addStatus(e, 'exalte', 999, { stacks: (st?.stacks ?? 0) + 1 });
        this.label(e, 'Exaltation');
      }
    }
    if (this.affix('braises')) {
      const cells = areaCells(this.s, 'cross', u.pos, u.pos).filter(c => !isBlocked(this.s, c));
      this.addZone('fire', cells, 200, K.feuAuSol, u);
    }
  }

  /** Raid : Soufflets (Forgeronne, Avatar) et cumuls d'Attisée. */
  private raidBossTurn(u: Unit) {
    const every = SOUFFLET_EVERY[u.kind];
    if (!every) return;
    if (u.turnCount % every === 0) {
      const pts = [...((this.s as BattleState & { summonPoints?: Pos[] }).summonPoints ?? [])].sort((a, c) => dist(c, u.pos) - dist(a, u.pos));
      // point libre le plus éloigné du boss, sinon une case voisine
      const cands = [...pts.filter(p => !unitAt(this.s, p)), ...pts.map(p => this.freeAdjacent(p, p)).filter((p): p is Pos => !!p)];
      for (const free of cands) {
        const sf = this.spawn('soufflet', free, `soufflet-${++this.s.seq}`, Infinity);
        this.emit({ t: 'summon', unitId: sf.id });
        this.label(sf, 'Soufflet !');
        break;
      }
    }
    const live = this.alive('enemy').some(o => o.kind === 'soufflet');
    const st = this.status(u, 'attise');
    if (live) this.addStatus(u, 'attise', 999, { stacks: (st?.stacks ?? 0) + 1 });
    else if (st) this.removeStatus(u, 'attise');
  }

  private summonAdds(boss: Unit) {
    boss.aiState.summoned = 1;
    const pts = (this.s as BattleState & { summonPoints?: Pos[] }).summonPoints ?? [];
    let n = this.s.units.filter(u => u.kind === 'pyromancien').length;
    for (const p of pts) {
      const free = unitAt(this.s, p) ? this.freeAdjacent(p, p) : p;
      if (!free) continue;
      n++;
      const add = this.spawn('pyromancien', free, `pyromancien-${n}`, this.s.time + 50);
      this.emit({ t: 'summon', unitId: add.id });
      planIntent(this, add);
    }
  }

  heal(src: Unit, tgt: Unit, amount: number) {
    if (tgt.state !== 'alive') return;
    const a = Math.min(tgt.maxHp - tgt.hp, Math.round(amount * (1 + src.versa / 200) * (1 + this.auraOn(src, 'auraArdeur'))));
    tgt.hp += a;
    this.emit({ t: 'heal', sourceId: src.id, targetId: tgt.id, amount: a, hp: tgt.hp, ab: this.cause ?? undefined });
  }

  shield(src: Unit, tgt: Unit, amount: number, turns = 3, cap = 0.6) {
    if (tgt.state !== 'alive') return;
    const v = Math.round(amount);
    const cur = this.status(tgt, 'protege');
    const total = Math.min(Math.round(tgt.maxHp * cap), (cur?.value ?? 0) + v);
    this.addStatus(tgt, 'protege', turns, { value: total, sourceId: src.id });
    this.emit({ t: 'shield', sourceId: src.id, targetId: tgt.id, amount: v, ab: this.cause ?? undefined });
  }

  addStatus(u: Unit, id: StatusId, turns: number, extra: { sourceId?: string; value?: number; stacks?: number } = {}) {
    if (u.state !== 'alive') return;
    const cur = this.status(u, id);
    if (cur) {
      cur.turns = Math.max(cur.turns, turns);
      if (extra.value !== undefined) cur.value = extra.value;
      if (extra.stacks !== undefined) cur.stacks = extra.stacks;
      if (extra.sourceId) cur.sourceId = extra.sourceId;
    } else u.statuses.push({ id, turns, ...extra });
    this.emit({ t: 'statusAdd', unitId: u.id, status: id, stacks: extra.stacks });
  }

  removeStatus(u: Unit, id: StatusId) {
    const before = u.statuses.length;
    u.statuses = u.statuses.filter(st => st.id !== id);
    if (u.statuses.length !== before) this.emit({ t: 'statusRemove', unitId: u.id, status: id });
  }

  gainResource(u: Unit, n: number) {
    if (!u.resource) return;
    const before = u.resource.cur;
    u.resource.cur = Math.max(0, Math.min(u.resource.max, u.resource.cur + n));
    if (u.resource.cur !== before) this.emit({ t: 'resource', unitId: u.id, cur: u.resource.cur });
  }

  combo(u: Unit, label: string, momentum: number) {
    this.emit({ t: 'combo', unitId: u.id, label });
    if (u.team === 'hero') {
      this.s.momentum = Math.min(100, this.s.momentum + momentum + (this.perk(u, 'sceauElan') ? 5 : 0));
      this.emit({ t: 'momentum', value: this.s.momentum });
    }
  }

  addZone(kind: Zone['kind'], cells: Pos[], duration: number, value: number, owner: Unit) {
    const z: Zone = { id: `z${++this.s.seq}`, kind, cells: cells.map(c => ({ ...c })), expiresAt: this.s.time + duration, value, ownerId: owner.id, team: owner.team };
    this.s.zones.push(z);
    this.emit({ t: 'zoneAdd', zone: z });
  }

  /** Ordre prévisionnel des prochains tours (pour la frise). */
  forecast(n = 10): { unitId: string; at: number }[] {
    const sim = this.s.units.filter(u => u.state !== 'dead' && !u.pet).map(u => ({ id: u.id, at: u.nextAt, step: Math.round(TIME_COST.N * u.speed * hasteFactor(u.haste)), hero: u.team === 'hero' }));
    const cur = this.current();
    const out: { unitId: string; at: number }[] = [];
    if (cur && cur.state !== 'dead') {
      out.push({ unitId: cur.id, at: this.s.time });
      const c = sim.find(x => x.id === cur.id);
      if (c) c.at += c.step;
    }
    while (out.length < n && sim.length) {
      sim.sort((a, b) => a.at - b.at || (a.hero === b.hero ? 0 : a.hero ? -1 : 1));
      out.push({ unitId: sim[0].id, at: sim[0].at });
      sim[0].at += sim[0].step;
    }
    return out;
  }
}
