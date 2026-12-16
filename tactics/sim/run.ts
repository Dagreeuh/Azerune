// Simulateur d'équilibrage. Usage : npm run sim -- [rencontre] [nombre] [normal|heroique]
import { ENCOUNTERS } from '../data/encounters';
import type { Difficulty } from '../engine/types';
import { simulate } from './simulate';

const ids = process.argv[2] && process.argv[2] !== 'all' ? [process.argv[2]] : Object.keys(ENCOUNTERS);
const n = Number(process.argv[3] ?? 50);
const diffs: Difficulty[] = process.argv[4] ? [process.argv[4] as Difficulty] : ['normal', 'heroique'];
for (const diff of diffs) for (const id of ids) {
  let wins = 0, turns = 0, standing = 0, stuck = 0, mana = 0;
  for (let seed = 1; seed <= n; seed++) {
    const r = simulate(id, seed, diff);
    if (r.outcome === 'victory') { wins++; standing += r.heroesStanding; }
    if (r.outcome === 'ongoing') stuck++;
    turns += r.turns;
    mana += r.priestMana;
  }
  console.log(`${diff} · ${id}: victoires ${wins}/${n} · tours ${(turns / n).toFixed(0)} · héros debout ${(standing / Math.max(1, wins)).toFixed(2)} · Mana finale du Prêtre ${(mana / n).toFixed(0)} · bloqués ${stuck}`);
}
