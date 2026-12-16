import { ABILITIES, K } from '../data/abilities';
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

/** Grosses incantations de boss : seule la Rupture les annule. */
const BIG_CAST = ['eruption', 'effondrement'];
const bigCast = (t: Unit) => BIG_CAST.includes(t.cast?.abilityId ?? '') || BIG_CAST.includes(t.intent?.abilityId ?? '');

function score(b: Battle, u: Unit, entries: PreviewEntry[], abilityId: string): number {
  let sc = 0;
  for (const e of entries) {
    const t = b.unit(e.unitId);
    if (!t) continue;
    if (e.kind === 'damage') {
      const real = Math.min(e.amount, t.hp + 1);
      sc += t.team === u.team ? -real * 2 : real * (real >= t.hp ? 1.6 : 1) * (t.kind === 'soufflet' ? 1.8 : 1);
    } else if (e.kind === 'heal') sc += Math.min(e.amount, t.maxHp - t.hp) * 1.1;
    else if (e.kind === 'shield') sc += e.amount * (t.hp < t.maxHp * 0.8 || t.role === 'tank' ? 0.7 : 0.35);
    else if (e.kind === 'status' && e.label === 'RUPTURE !') sc += BIG_CAST.includes(t.cast?.abilityId ?? '') ? 400 : 60;
    else if (e.kind === 'status' && e.label?.startsWith('Rupture +')) sc += e.amount * (bigCast(t) ? 4 : 1);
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
  // Druide : l'Éclosion sert aux urgences, sinon elle gâche une floraison
  if (abilityId === 'eclosion') {
    const h = entries.find(e => e.kind === 'heal');
    const t = h && b.unit(h.unitId);
    sc += t && t.hp < t.maxHp * 0.4 ? 40 : -30;
  }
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

/** Valeur d'une Régénération (Bourgeon, Bosquet) : soin attendu sur la durée, floraison comprise. */
function regenScore(b: Battle, u: Unit, id: string, p: Pos): number {
  const tick = K.regen * u.power * (b.tal(u, 'semis') ? 0.8 : 1);
  const total = tick * (b.tal(u, 'croissanceRapide') ? 2 : K.regenTours);
  const one = (t: Unit) => {
    const cur = b.status(t, 'regen');
    if (cur && cur.turns > 1) return -15;
    const threat = b.alive('enemy').some(e => e.intent?.targetId === t.id) || t.role === 'tank' ? 40 : 0;
    return Math.min(t.maxHp - t.hp + threat, total) + 10;
  };
  if (id === 'bourgeon') {
    const t = b.heroes().find(h => eq(h.pos, p));
    if (!t) return 0;
    const jump = b.heroes().some(h => h.id !== t.id && cheb(h.pos, t.pos) <= 1) ? 15 : 0;
    return one(t) + jump;
  }
  const cells = b.affectedCells(u, id, p);
  const hit = b.heroes().filter(h => cells.some(c => eq(c, h.pos)));
  return hit.length < 2 ? 0 : hit.reduce((s, h) => s + one(h) * 0.9, 0);
}

/** Valeur des Ronces : ennemis dans la zone ou qui s'en approchent. */
function roncesScore(b: Battle, u: Unit, p: Pos): number {
  const cells = b.affectedCells(u, 'ronces', p);
  let sc = 0;
  for (const e of b.alive('enemy')) {
    const inside = cells.some(c => eq(c, e.pos));
    const near = cells.some(c => dist(c, e.pos) <= 2);
    // sur le boss : +20 de Rupture à chaque début de tour dans les Ronces (vital contre l'Éruption)
    const erupt = bigCast(e);
    if (inside) sc += e.boss ? (erupt ? 140 : 45) : 30;
    else if (near && e.intent && ABILITIES[e.intent.abilityId].melee) sc += 15;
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

function danger(b: Battle, p: Pos, u: Unit): number {
  let d = 0;
  for (const e of b.alive('enemy')) if (e.cast && e.cast.abilityId !== 'chaineBrulante' && e.cast.cells.some(c => eq(c, p))) d += 60;
  if (b.zonesAt(p, 'fire').length) d += 30;
  const others = b.heroes().filter(h => h.id !== u.id);
  // Marque d'isolement : s'écarter du héros marqué (ou des autres si c'est soi)
  if (b.has(u, 'isolement')) d += 45 * others.filter(h => dist(h.pos, p) <= 2).length;
  else if (others.some(h => b.has(h, 'isolement') && dist(h.pos, p) <= 2)) d += 45;
  // Chaîne brûlante : se regrouper autour du héros visé pour partager les dégâts
  if (b.has(u, 'chaine')) d -= 25 * Math.min(3, others.filter(h => cheb(h.pos, p) <= 1).length);
  else if (u.hp > u.maxHp * 0.5 && !b.has(u, 'isolement') && others.some(h => b.has(h, 'chaine') && cheb(h.pos, p) <= 1)) d -= 30;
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
    case 'druide': return !u.aiState.renaissance && b.heroes().some(h => h.id !== u.id && h.hp < h.maxHp * 0.6) ? 'renaissance' : !u.cooldowns.peauEcorce ? 'peauEcorce' : 'renaissance';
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
      const posPenalty = danger(b, from, u) + (eq(from, u.pos) ? 0 : 1);
      for (const id of u.abilities) {
        if (ABILITIES[id].free || !b.canUse(u, id).ok) continue;
        for (const target of b.validTargets(u, id, from)) {
          const base = id === 'relever' ? 400 : id === 'piegeGlace' ? trapScore(b, target)
            : id === 'totemSoin' || id === 'totemEntrave' ? totemScore(b, u, id, target)
            : id === 'bourgeon' || id === 'bosquet' ? regenScore(b, u, id, target)
            : id === 'ronces' ? roncesScore(b, u, target)
            : score(b, u, b.preview(u, id, target, from), id) - (id === 'reflux' && !b.perk(u, 'conqueAbysses') ? 25 * (b.unit(b.s.units.find(o => o.totem && o.pos.x === target.x && o.pos.y === target.y)?.id)?.aiState.life ?? 0) : 0);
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
        const sc = Math.abs((dv < 0 ? 99 : dv) - keep) * 10 + danger(b, r.pos, u);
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
