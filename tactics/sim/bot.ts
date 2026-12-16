import { ABILITIES } from '../data/abilities';
import type { Battle } from '../engine/battle';
import { dist, eq, pathDistances, idx } from '../engine/grid';
import type { BattleEvent, Pos, PreviewEntry, Unit } from '../engine/types';

/**
 * Pilote automatique simple pour les héros : sert au simulateur d'équilibrage,
 * aux tests de robustesse et au bouton « Auto » du prototype.
 */
const STATUS_VALUE: Record<string, number> = {
  'Exposé': 30, 'Ralenti': 15, 'Gelé': 40, 'Affaibli': 22, 'Provoqué': 25, 'Rempart': 45, 'Gardé': 20,
  'Grâce différée': 0, 'Saignement': 18, 'Esquive': 15, 'Hémorragie !': 0, 'Éclat !': 0,
};

const HUNT_RANGE: Record<string, number> = { tirVise: 2, harpon: 2, taillade: 1, assautSauvage: 1 };

function score(b: Battle, u: Unit, entries: PreviewEntry[], abilityId: string): number {
  let sc = 0;
  for (const e of entries) {
    const t = b.unit(e.unitId);
    if (!t) continue;
    if (e.kind === 'damage') {
      const real = Math.min(e.amount, t.hp + 1);
      sc += t.team === u.team ? -real * 2 : real * (real >= t.hp ? 1.6 : 1);
    } else if (e.kind === 'heal') sc += Math.min(e.amount, t.maxHp - t.hp) * 1.1;
    else if (e.kind === 'shield') sc += e.amount * (t.hp < t.maxHp * 0.8 || t.role === 'tank' ? 0.7 : 0.35);
    else if (e.kind === 'status' && e.label === 'RUPTURE !') sc += t.cast?.abilityId === 'eruption' ? 400 : 60;
    else if (e.kind === 'status' && e.label?.startsWith('Rupture +')) sc += e.amount * (t.cast?.abilityId === 'eruption' || t.intent?.abilityId === 'eruption' ? 4 : 1);
    else if (e.kind === 'status' && e.label) {
      let v = STATUS_VALUE[e.label] ?? 5;
      if (e.label === 'Rempart' && u.hp > u.maxHp * 0.75) v = 5;
      if (e.label === 'Provoqué' && t.intent?.targetId === u.id) v = 0;
      sc += v;
    }
  }
  if (abilityId === 'grace') {
    const t = entries.find(e => e.kind === 'status');
    const tu = t && b.unit(t.unitId);
    if (tu) sc += tu.hp < tu.maxHp * 0.6 ? 120 : 5;
  }
  if (abilityId === 'sanctuaire') sc += 20 * b.alive('hero').filter(h => entries.some(() => true) && h.hp < h.maxHp * 0.7).length;
  if (abilityId === 'execution') sc -= ((u.resource?.max ?? 5) - (u.resource?.cur ?? 0)) * 18;
  // Chasseur : alterner les portées pour la Traque
  const range = HUNT_RANGE[abilityId];
  if (range) {
    const last = u.aiState.lastRange ?? 0;
    if (last && last !== range) sc += b.tal(u, 'rythmeEffrene') ? 45 : 30;
    else if (last === range && b.tal(u, 'rythmeEffrene')) sc -= 15 * (u.resource?.cur ?? 0);
  }
  return sc;
}

const cheb = (a: Pos, c: Pos) => Math.max(Math.abs(a.x - c.x), Math.abs(a.y - c.y));

/** Valeur d'un totem posé sur `p` : blessés autour (soin) ou ennemis autour (entrave). */
function totemScore(b: Battle, u: Unit, id: string, p: Pos): number {
  const same = b.totemsOf(u).find(t => t.kind === id);
  let sc = same && (same.aiState.life ?? 0) > 1 ? -40 : 10;
  if (id === 'totemSoin') {
    for (const a of b.alive('hero')) if (!a.totem && cheb(a.pos, p) <= 1) sc += Math.min(a.maxHp - a.hp, 40) * 0.8 + 8;
  } else {
    const r = b.tal(u, 'entraveProfonde') ? 2 : 1;
    for (const e of b.alive('enemy')) if (cheb(e.pos, p) <= r + 1) sc += e.boss ? 45 : 25;
  }
  return sc;
}

/** Valeur d'un piège : sur le chemin d'un ennemi qui marche vers un héros. */
function trapScore(b: Battle, p: Pos): number {
  let best = 0;
  for (const e of b.alive('enemy')) {
    if (e.boss || b.has(e, 'gele') || !e.intent) continue;
    const t = b.unit(e.intent.targetId);
    if (!t || !ABILITIES[e.intent.abilityId].melee || dist(e.pos, t.pos) <= 1) continue;
    const de = dist(e.pos, p), dt = dist(t.pos, p);
    if (de + dt <= dist(e.pos, t.pos) + 1 && de <= e.move) best = Math.max(best, 45);
  }
  return best;
}

function danger(b: Battle, p: Pos): number {
  let d = 0;
  for (const e of b.alive('enemy')) if (e.cast?.cells.some(c => eq(c, p))) d += 60;
  if (b.zonesAt(p, 'fire').length) d += 30;
  return d;
}

function chooseReaction(b: Battle, u: Unit): string | null {
  const enemies = b.alive('enemy');
  const castSoon = (range: number) => enemies.some(e => e.intent && ABILITIES[e.intent.abilityId].cast && !e.cast && dist(e.pos, u.pos) <= range);
  switch (u.kind) {
    case 'guerrier': return castSoon(1) ? 'heurtInterruptif' : 'interposition';
    case 'voleur': return castSoon(1) ? 'coupSec' : 'derobade';
    case 'mage': return !u.cooldowns.dissipation && castSoon(6) ? 'dissipation' : 'carapace';
    case 'pretre': return enemies.some(e => e.intent?.heavy) ? 'egideReflexe' : 'soinUrgence';
    case 'chaman': return !u.cooldowns.cisaille && castSoon(3) ? 'cisaille' : !u.cooldowns.totemSalvateur ? 'totemSalvateur' : 'cisaille';
    case 'chasseur': return enemies.some(e => e.intent?.targetId === u.id && ABILITIES[e.intent.abilityId].melee) ? 'bondArriere' : 'tirCouverture';
  }
  return u.reactions[0] ?? null;
}

/** Joue entièrement le tour du héros courant. Retourne les événements produits. */
export function playHeroTurn(b: Battle): BattleEvent[] {
  const ev: BattleEvent[] = [];
  const u = b.current();
  if (!u || !b.isHeroTurn()) return ev;
  if (b.s.momentum >= 100) ev.push(...b.useMomentum());

  while (u.actions > 0 && b.s.outcome === 'ongoing') {
    const positions: Pos[] = [u.pos];
    if (!u.moved) for (const r of b.moveTargets(u).values()) if (!eq(r.pos, u.pos)) positions.push(r.pos);
    let best: { from: Pos; id: string; target: Pos; sc: number } | undefined;
    for (const from of positions) {
      const posPenalty = danger(b, from) + (eq(from, u.pos) ? 0 : 1);
      for (const id of u.abilities) {
        if (ABILITIES[id].free || !b.canUse(u, id).ok) continue;
        for (const target of b.validTargets(u, id, from)) {
          const base = id === 'relever' ? 400 : id === 'piegeGlace' ? trapScore(b, target)
            : id === 'totemSoin' || id === 'totemEntrave' ? totemScore(b, u, id, target)
            : score(b, u, b.preview(u, id, target, from), id) - (id === 'reflux' ? 25 * (b.unit(b.s.units.find(o => o.totem && o.pos.x === target.x && o.pos.y === target.y)?.id)?.aiState.life ?? 0) : 0);
          const sc = base - posPenalty;
          if (!best || sc > best.sc) best = { from, id, target, sc };
        }
      }
    }
    if (!best || best.sc <= 0) break;
    if (!eq(best.from, u.pos)) ev.push(...b.move(best.from));
    const before = u.actions;
    ev.push(...b.useAbility(best.id, best.target));
    if (u.actions === before) break;
  }

  // se rapprocher si rien d'utile n'a été fait
  if (!u.moved && b.s.outcome === 'ongoing') {
    const enemies = b.alive('enemy');
    if (enemies.length) {
      const goal = enemies.sort((a, c) => dist(a.pos, u.pos) - dist(c.pos, u.pos))[0];
      const d = pathDistances(b.s, goal.pos);
      const keep = u.role === 'ranged' || u.role === 'healer' ? 4 : 1;
      let bestPos: Pos | undefined; let bestSc = Infinity;
      for (const r of b.moveTargets(u).values()) {
        const dv = d[idx(b.s, r.pos)];
        const sc = Math.abs((dv < 0 ? 99 : dv) - keep) * 10 + danger(b, r.pos);
        if (sc < bestSc) { bestSc = sc; bestPos = r.pos; }
      }
      if (bestPos && !eq(bestPos, u.pos)) ev.push(...b.move(bestPos));
    }
  }
  if (b.s.outcome === 'ongoing') {
    const r = chooseReaction(b, u);
    if (!b.armReaction(r)) b.armReaction(u.reactions.find(x => x !== r) ?? null);
    ev.push(...b.endTurn());
  }
  return ev;
}
