import type { AreaKind, BattleState, Pos, Unit } from './types';

export const DIRS: Pos[] = [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }];

export const eq = (a: Pos, b: Pos) => a.x === b.x && a.y === b.y;
export const dist = (a: Pos, b: Pos) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
export const idx = (s: { width: number }, p: Pos) => p.y * s.width + p.x;
export const inBounds = (s: { width: number; height: number }, p: Pos) => p.x >= 0 && p.y >= 0 && p.x < s.width && p.y < s.height;
export const isBlocked = (s: BattleState, p: Pos) => !inBounds(s, p) || s.blocked[idx(s, p)];
export const opposite = (from: Pos, center: Pos): Pos => ({ x: 2 * center.x - from.x, y: 2 * center.y - from.y });

export function unitAt(s: BattleState, p: Pos): Unit | undefined {
  return s.units.find(u => u.state !== 'dead' && u.pos.x === p.x && u.pos.y === p.y);
}

/** Ligne de vue (Bresenham) : seuls les obstacles bloquent, pas les unités. */
export function hasLos(s: BattleState, a: Pos, b: Pos): boolean {
  let x0 = a.x, y0 = a.y;
  const dx = Math.abs(b.x - x0), dy = -Math.abs(b.y - y0);
  const sx = x0 < b.x ? 1 : -1, sy = y0 < b.y ? 1 : -1;
  let err = dx + dy;
  while (!(x0 === b.x && y0 === b.y)) {
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x0 += sx; }
    if (e2 <= dx) { err += dx; y0 += sy; }
    if (x0 === b.x && y0 === b.y) break;
    if (s.blocked[y0 * s.width + x0]) return false;
  }
  return true;
}

export interface Reach { pos: Pos; path: Pos[] }

/** Cases atteignables : on traverse les alliés, pas les ennemis ni les obstacles. */
export function reachable(s: BattleState, u: Unit, maxMove: number, avoid?: (p: Pos) => boolean): Map<number, Reach> {
  const out = new Map<number, Reach>();
  const start = { x: u.pos.x, y: u.pos.y };
  out.set(idx(s, start), { pos: start, path: [start] });
  let frontier: Reach[] = [{ pos: start, path: [start] }];
  for (let step = 0; step < maxMove; step++) {
    const next: Reach[] = [];
    for (const r of frontier) {
      for (const d of DIRS) {
        const p = { x: r.pos.x + d.x, y: r.pos.y + d.y };
        if (isBlocked(s, p) || out.has(idx(s, p))) continue;
        const occ = unitAt(s, p);
        if (occ && occ.team !== u.team) continue;
        if (avoid && avoid(p)) continue;
        const reach = { pos: p, path: [...r.path, p] };
        out.set(idx(s, p), reach);
        next.push(reach);
      }
    }
    frontier = next;
  }
  // on ne peut pas s'arrêter sur une case occupée
  for (const [k, r] of out) {
    const occ = unitAt(s, r.pos);
    if (occ && occ.id !== u.id) out.delete(k);
  }
  return out;
}

/** Distance de chemin (BFS sans limite) en ignorant les unités, pour l'IA. */
export function pathDistances(s: BattleState, from: Pos): Int32Array {
  const d = new Int32Array(s.width * s.height).fill(-1);
  d[idx(s, from)] = 0;
  const q: Pos[] = [from];
  for (let i = 0; i < q.length; i++) {
    const c = q[i];
    for (const dir of DIRS) {
      const p = { x: c.x + dir.x, y: c.y + dir.y };
      if (isBlocked(s, p) || d[idx(s, p)] >= 0) continue;
      d[idx(s, p)] = d[idx(s, c)] + 1;
      q.push(p);
    }
  }
  return d;
}

export function areaCells(s: BattleState, kind: AreaKind | undefined, center: Pos, origin: Pos): Pos[] {
  const cells: Pos[] = [];
  const add = (p: Pos) => { if (inBounds(s, p) && !s.blocked[idx(s, p)]) cells.push(p); };
  switch (kind) {
    case 'square3': case 'square5': case 'square7': {
      const r = kind === 'square3' ? 1 : kind === 'square5' ? 2 : 3;
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) add({ x: center.x + dx, y: center.y + dy });
    } break;
    case 'cross':
      add(center);
      for (const d of DIRS) add({ x: center.x + d.x, y: center.y + d.y });
      break;
    case 'adjacentSelf':
      for (const d of DIRS) add({ x: origin.x + d.x, y: origin.y + d.y });
      break;
    case 'cone': {
      // cône de profondeur 3 vers la cible : largeurs 1, 3, 5
      const dx = center.x - origin.x, dy = center.y - origin.y;
      const dir = Math.abs(dx) >= Math.abs(dy) ? { x: Math.sign(dx) || 1, y: 0 } : { x: 0, y: Math.sign(dy) || 1 };
      const perp = { x: dir.y, y: dir.x };
      for (let depth = 1; depth <= 3; depth++) {
        for (let w = -(depth - 1); w <= depth - 1; w++) {
          add({ x: origin.x + dir.x * depth + perp.x * w, y: origin.y + dir.y * depth + perp.y * w });
        }
      }
      break;
    }
    case 'diamond2':
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (Math.abs(dx) + Math.abs(dy) <= 2) add({ x: center.x + dx, y: center.y + dy });
      break;
    case 'room':
      for (let y = 0; y < s.height; y++) for (let x = 0; x < s.width; x++) add({ x, y });
      break;
    default:
      add(center);
  }
  return cells;
}
