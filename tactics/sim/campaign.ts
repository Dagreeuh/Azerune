// Simulateur de la campagne : chaque combat, pour chaque classe de champion, avec ses compagnons (bots) et son niveau.
// Usage : npm run campagne -- [essais par classe] [combat]
import { CAMPAIGN, ROLE_CLASSES, companionRoles } from '../data/campaign';
import { Battle } from '../engine/battle';
import { playHeroTurn } from './bot';
import { loadoutsFor } from './simulate';

const n = Number(process.argv[2] || 10);
const only = process.argv[3];
const MAINS = ['guerrier', 'paladin', 'pretre', 'chaman', 'druide', 'voleur', 'mage', 'chasseur'];
let level = 1;
for (const f of CAMPAIGN) {
  if (only && f.id !== only) { if (f.levelUp) level++; continue; }
  const rows: string[] = [];
  let wins = 0, total = 0, turns = 0, downs = 0, time = 0, maxTime = 0;
  for (const main of MAINS) {
    let w = 0;
    for (let seed = 1; seed <= n; seed++) {
      // compagnons : une classe du rôle demandé, variée selon l'essai
      const party = [main];
      for (const role of companionRoles(main)) {
        const opts = ROLE_CLASSES[role].filter(k => !party.includes(k));
        party.push(opts[(seed + party.length) % opts.length]);
      }
      const group = party.slice(0, f.size);
      const lo = loadoutsFor(0, main);
      for (const k of group) lo[k].level = level;
      const b = Battle.create(f.encounter, seed * 31 + 7, 'normal', lo, undefined, group);
      b.start();
      let g = 0;
      while (b.s.outcome === 'ongoing' && g++ < 500) playHeroTurn(b);
      if (b.s.outcome === 'victory') w++;
      turns += b.s.turn; downs += b.s.downs; total++; time += b.s.time / 100; maxTime = Math.max(maxTime, b.s.time / 100);
    }
    wins += w;
    rows.push(`${main} ${w}/${n}`);
  }
  console.log(`${f.n}. ${f.title} (niv. ${level}, ${f.size} héros, ennemis ×${f.encounter.enemyScale}) : ${wins}/${total} · tours ${(turns / total).toFixed(0)} · à terre ${(downs / total).toFixed(1)} · temps ${(time / total).toFixed(1)} (max ${maxTime.toFixed(1)})${f.encounter.turnLimit ? ` / limite ${f.encounter.turnLimit}` : ''}\n   ${rows.join(' · ')}`);
  if (f.levelUp) level++;
}
