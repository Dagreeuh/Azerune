// Simulateur d'équilibrage.
// Usage : npm run sim -- [rencontre|all] [nombre] [normal|heroique|both] [none|a|b|each] [groupe : guerrier,pretre,chasseur,mage] [champion : les autres jouent en bots]
//   each : pour chaque classe, essaie les 8 combinaisons de talents (les autres héros en « aaa »).
import { ENCOUNTERS } from '../data/encounters';
import { TALENTS } from '../data/talents';
import type { Difficulty } from '../engine/types';
import { simulate } from './simulate';

const ids = process.argv[2] && process.argv[2] !== 'all' ? [process.argv[2]] : Object.keys(ENCOUNTERS);
const n = Number(process.argv[3] ?? 50);
const diffs: Difficulty[] = process.argv[4] && process.argv[4] !== 'both' ? [process.argv[4] as Difficulty] : ['normal', 'heroique'];
const mode = process.argv[5] ?? 'none';
const party = process.argv[6]?.split(',');
/** 7ᵉ argument : classe du champion (les autres héros jouent en bots). */
const main = process.argv[7];

type Cfg = { label: string; talents?: 0 | 1 | Record<string, string> };
const cfgs: Cfg[] = [];
if (mode === 'none') cfgs.push({ label: 'sans talents' });
if (mode === 'a') cfgs.push({ label: 'talents A', talents: 0 });
if (mode === 'b') cfgs.push({ label: 'talents B', talents: 1 });
if (mode === 'each') {
  const combos = ['aaa', 'aab', 'aba', 'abb', 'baa', 'bab', 'bba', 'bbb'];
  for (const k of party ?? Object.keys(TALENTS)) for (const c of combos) {
    cfgs.push({ label: `${k} ${c}`, talents: Object.fromEntries(Object.keys(TALENTS).map(o => [o, o === k ? c : 'aaa'])) });
  }
}

for (const diff of diffs) for (const id of ids) for (const cfg of cfgs) {
  let wins = 0, turns = 0, standing = 0, stuck = 0, mana = 0;
  for (let seed = 1; seed <= n; seed++) {
    const r = simulate(id, seed, diff, cfg.talents, party, main);
    if (r.outcome === 'victory') { wins++; standing += r.heroesStanding; }
    if (r.outcome === 'ongoing') stuck++;
    turns += r.turns;
    mana += r.priestMana;
  }
  console.log(`${diff} · ${id} · ${cfg.label}: victoires ${wins}/${n} · tours ${(turns / n).toFixed(0)} · debout ${(standing / Math.max(1, wins)).toFixed(2)} · Mana ${(mana / n).toFixed(0)} · bloqués ${stuck}`);
}
