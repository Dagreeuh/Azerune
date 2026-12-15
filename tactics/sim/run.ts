// Simulateur d'équilibrage. Usage : npm run sim -- [rencontre] [nombre]
import { ENCOUNTERS } from '../data/encounters';
import { simulate } from './simulate';

const ids = process.argv[2] ? [process.argv[2]] : Object.keys(ENCOUNTERS);
const n = Number(process.argv[3] ?? 50);
for (const id of ids) {
  let wins = 0, turns = 0, standing = 0, stuck = 0;
  for (let seed = 1; seed <= n; seed++) {
    const r = simulate(id, seed);
    if (r.outcome === 'victory') { wins++; standing += r.heroesStanding; }
    if (r.outcome === 'ongoing') stuck++;
    turns += r.turns;
  }
  console.log(`${id}: victoires ${wins}/${n} · tours moyens ${(turns / n).toFixed(0)} · héros debout (victoires) ${(standing / Math.max(1, wins)).toFixed(2)} · bloqués ${stuck}`);
}
