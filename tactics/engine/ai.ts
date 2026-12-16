import { ABILITIES } from '../data/abilities';
import type { Battle } from './battle';
import { dist, eq, hasLos, idx, pathDistances, reachable } from './grid';
import type { Intent, Pos, Unit } from './types';

const BOSS_PATTERN = ['frappeBoss', 'balayage', 'frappeBoss', 'embrasement', 'eruption'];

function nearest(b: Battle, u: Unit, list: Unit[]): Unit | undefined {
  const d = pathDistances(b.s, u.pos);
  const score = (h: Unit) => {
    const v = d[idx(b.s, h.pos)];
    return v < 0 ? 999 : v;
  };
  return [...list].sort((a, c) => score(a) - score(c) || a.hp - c.hp)[0];
}

function chooseTarget(b: Battle, u: Unit, abilityId: string): Unit | undefined {
  // les compagnons ne sont pas des cibles prioritaires : l'IA vise les héros
  const heroes = b.heroes();
  if (!heroes.length) return undefined;
  const taunt = b.status(u, 'provoque');
  const taunter = b.unit(taunt?.sourceId);
  if (taunter && taunter.state === 'alive' && ABILITIES[abilityId].target === 'enemy') return taunter;
  switch (u.ai) {
    case 'rodeur':
      return [...heroes].sort((a, c) => a.hp - c.hp || dist(a.pos, u.pos) - dist(c.pos, u.pos))[0];
    case 'pyro': {
      const count = (h: Unit) => heroes.filter(o => dist(o.pos, h.pos) <= 1).length;
      return [...heroes].sort((a, c) => count(c) - count(a) || dist(a.pos, u.pos) - dist(c.pos, u.pos))[0];
    }
    default: {
      const w = b.zocWarrior(u);
      return w ?? nearest(b, u, heroes);
    }
  }
}

/** Calcule et affiche l'intention du prochain tour d'un ennemi. */
export function planIntent(b: Battle, u: Unit) {
  if (u.state !== 'alive') return;
  let intent: Intent | null = null;
  if (u.cast) {
    const d = ABILITIES[u.cast.abilityId];
    intent = { abilityId: d.id, targetId: u.cast.targetId, label: `${d.name} (${u.cast.turnsLeft})`, heavy: true };
  } else {
    let abilityId = 'coup';
    let target: Unit | undefined;
    switch (u.ai) {
      case 'brute': abilityId = (u.aiState.n ?? 0) % 2 === 1 ? 'coupLourd' : 'coup'; break;
      case 'rodeur': abilityId = 'dague'; break;
      case 'pyro': abilityId = 'bouleDeFeu'; break;
      case 'boss': abilityId = BOSS_PATTERN[(u.aiState.p ?? 0) % BOSS_PATTERN.length]; break;
      case 'acolyte': {
        const allies = b.alive('enemy');
        const hurt = allies.filter(a => a.hp < a.maxHp * 0.75).sort((a, c) => a.hp / a.maxHp - c.hp / c.maxHp)[0];
        const bare = allies.filter(a => a.id !== u.id && !b.has(a, 'protege')).sort((a, c) => (c.boss ? 1 : 0) - (a.boss ? 1 : 0) || a.hp / a.maxHp - c.hp / c.maxHp)[0];
        if (hurt) { abilityId = 'soinSombre'; target = hurt; }
        else if (bare) { abilityId = 'voile'; target = bare; }
        else abilityId = 'traitCendre';
        break;
      }
    }
    if (b.has(u, 'provoque') && ABILITIES[abilityId].target !== 'enemy') abilityId = u.ai === 'acolyte' ? 'traitCendre' : abilityId;
    const d = ABILITIES[abilityId];
    if (!target && d.target === 'enemy' && d.area !== 'cells') target = chooseTarget(b, u, abilityId);
    intent = { abilityId, targetId: target?.id, label: d.name, heavy: !!d.telegraphed || abilityId === 'coupLourd' };
  }
  u.intent = intent;
  b.emit({ t: 'intent', unitId: u.id, intent });
}

function canHitFrom(b: Battle, p: Pos, t: Pos, range: number): boolean {
  return dist(p, t) <= range && (range <= 1 || hasLos(b.s, p, t));
}

/** Déplace l'unité vers une case d'où elle peut agir sur `target`. */
function approach(b: Battle, u: Unit, target: Unit, range: number, kite: boolean) {
  const mv = b.effectiveMove(u);
  if (mv <= 0) return;
  const avoid = (p: Pos) => b.zonesAt(p, 'grele').length > 0 || b.zonesAt(p, 'fire').length > 0;
  const reach = reachable(b.s, u, mv, avoid);
  const fromTarget = pathDistances(b.s, target.pos);
  const heroes = b.heroes();
  const startZoc = b.zocWarrior(u);
  let best: { pos: Pos; path: Pos[] } | undefined;
  let bestScore = -Infinity;
  for (const r of reach.values()) {
    let score: number;
    if (canHitFrom(b, r.pos, target.pos, range)) {
      score = 1000 - r.path.length;
      if (kite) score += Math.min(...heroes.map(h => dist(h.pos, r.pos))) * 10;
    } else {
      const dv = fromTarget[idx(b.s, r.pos)];
      score = -(dv < 0 ? 999 : dv) * 10 - r.path.length;
    }
    if (startZoc && u.ai !== 'rodeur' && !b.zocWarrior(u, r.pos)) score -= 50;
    if (score > bestScore) { bestScore = score; best = r; }
  }
  if (!best || eq(best.pos, u.pos)) return;
  b.moveUnit(u, best.path);
  if (startZoc && startZoc.state === 'alive' && !b.zocWarrior(u)) b.sanction(u, startZoc);
}

export function runAI(b: Battle, u: Unit) {
  u.aiState.n = (u.aiState.n ?? 0) + 1;
  if (u.actions <= 0 || u.state !== 'alive') return;
  if (!u.intent || u.intent.abilityId === undefined) planIntent(b, u);
  let intent = u.intent!;
  let d = ABILITIES[intent.abilityId];
  let target = b.unit(intent.targetId);
  const invalid = !target || target.state !== 'alive' || (d.target === 'enemy' && target.team === u.team);
  const taunter = b.unit(b.status(u, 'provoque')?.sourceId);
  if ((d.target === 'enemy' && d.area !== 'cells' && invalid) || (taunter && taunter.state === 'alive' && d.target === 'enemy' && target?.id !== taunter.id)) {
    planIntent(b, u);
    intent = u.intent!;
    d = ABILITIES[intent.abilityId];
    target = b.unit(intent.targetId);
  }
  if (u.ai === 'boss') u.aiState.p = (u.aiState.p ?? 0) + 1;

  // capacités sans cible : Éruption, Embrasement
  if (d.target === 'self' || d.area === 'cells') {
    b.executeAbility(u, d, u.pos);
    return;
  }
  if (!target || target.state !== 'alive') return;
  const kite = u.ai === 'pyro' || u.ai === 'acolyte';
  approach(b, u, target, d.range, kite);
  if (u.state !== 'alive' || target.state !== 'alive') return;
  if (canHitFrom(b, u.pos, target.pos, d.range)) {
    b.executeAbility(u, d, target.pos);
  } else if (d.melee) {
    // repli : frapper un héros adjacent
    const adj = b.alive('hero').find(h => dist(h.pos, u.pos) === 1 && !h.pet) ?? b.alive('hero').find(h => dist(h.pos, u.pos) === 1);
    if (adj) b.executeAbility(u, ABILITIES[u.ai === 'boss' ? 'frappeBoss' : 'coup'], adj.pos);
  }
}
