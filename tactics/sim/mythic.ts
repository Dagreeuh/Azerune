// Usage : npm run mythic -- [niveau] [nombre] [affixes séparés par des virgules]
import { DUNGEON, rollAffixes } from '../data/dungeon';
import { simulateDungeon } from './dungeon';
import { loadoutsFor } from './simulate';

const level = Number(process.argv[2] ?? 2);
const n = Number(process.argv[3] ?? 10);
const affixes = process.argv[4] ? process.argv[4].split(',') : rollAffixes(level, 0);
let done = 0, turns = 0, wipes = 0, downs = 0, inTime = 0;
const all: number[] = [];
for (let seed = 1; seed <= n; seed++) {
  const r = simulateDungeon(level, affixes, seed, loadoutsFor(0));
  if (r.completed) { done++; all.push(r.turns); if (r.turns <= DUNGEON.limit) inTime++; }
  turns += r.turns; wipes += r.wipes; downs += r.downs;
}
all.sort((a, b) => a - b);
console.log(`+${level} [${affixes.join(', ')}] : terminés ${done}/${n} · dans les temps ${inTime}/${n} (limite ${DUNGEON.limit}) · tours moyens ${(turns / n).toFixed(1)} · médiane ${all[Math.floor(all.length / 2)]?.toFixed(1)} · wipes ${wipes} · à terre ${(downs / n).toFixed(1)}`);
