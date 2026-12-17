// Simulateur du raid : chaque boss joué au pilote automatique par 3 groupes de 6 types.
// Usage : npm run raid -- [boss|all] [budget d'équipement] [essais par groupe] [renforts : druide,chasseur] [relèvements par boss : 3 par défaut, -1 = illimité] [tanks : paladin | deux]
//   budget : niveau moyen × rareté de l'équipement du champion (100 = départ, ≈133 pour un champion niv. 115).
import { botItems } from '../data/items';
import { RAID_BOSSES, RENFORT_SCALE } from '../data/raid';
import { BOT_SCALE } from '../data/economy';
import { Battle } from '../engine/battle';
import { playHeroTurn } from './bot';
import { loadoutsFor } from './simulate';

const boss = process.argv[2] ?? 'all';
const budget = Number(process.argv[3] || 133);
const n = Number(process.argv[4] || 4);
const renforts = (process.argv[5] ?? '').split(',').filter(Boolean);
const revives = process.argv[6] ? Number(process.argv[6]) : undefined;
/** Tanks : « paladin » remplace le Guerrier, « deux » remplace le Chasseur par un Paladin (deux tanks). */
const tanks = process.argv[7] ?? '';
const PARTIES = [
  ['guerrier', 'pretre', 'druide', 'voleur', 'mage', 'chasseur'],
  ['guerrier', 'pretre', 'chaman', 'voleur', 'mage', 'chasseur'],
  ['guerrier', 'druide', 'chaman', 'voleur', 'mage', 'chasseur'],
].map(g => g.map(k => (tanks === 'paladin' && k === 'guerrier') || (tanks === 'deux' && k === 'chasseur') ? 'paladin' : k));

for (const enc of RAID_BOSSES.filter(e => boss === 'all' || e.id === boss)) {
  let wins = 0, bossTurns = 0, runs = 0, res = '';
  for (const party of PARTIES) for (let seed = 1; seed <= n; seed++) {
    const main = party.includes('voleur') ? 'voleur' : party[0];
    const lo = loadoutsFor(0);
    for (const k of party) {
      lo[k].items = botItems(k, budget);
      if (k !== main) lo[k].scale = renforts.includes(k) ? RENFORT_SCALE : BOT_SCALE;
    }
    const b = Battle.create(enc, seed, 'normal', lo, undefined, party);
    if (revives !== undefined) b.s.revivesLeft = revives < 0 ? undefined : revives;
    b.start();
    for (let g = 0; g < 800 && b.s.outcome === 'ongoing'; g++) playHeroTurn(b);
    const won = b.s.outcome === 'victory';
    wins += won ? 1 : 0;
    res += won ? 'V' : '.';
    bossTurns += b.s.units.find(u => u.boss)!.turnCount;
    runs++;
  }
  console.log(`${enc.name} · budget ${budget}: victoires ${wins}/${runs} ${res} · tours du boss ${(bossTurns / runs).toFixed(1)}`);
}
