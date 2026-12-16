// Simule un Mythique+ complet avec le pilote automatique (calibrage de la limite de tours).
import { DUNGEON, roomTurns } from '../data/dungeon';
import { ENCOUNTERS } from '../data/encounters';
import { Battle } from '../engine/battle';
import type { HeroLoadout } from '../engine/types';
import { playHeroTurn } from './bot';

export function simulateDungeon(level: number, affixes: string[], seed: number, loadouts: Record<string, HeroLoadout> = {}) {
  let turns = 0, wipes = 0, downs = 0;
  for (const [i, room] of DUNGEON.rooms.entries()) {
    let cleared = false;
    for (let attempt = 0; attempt < 4 && !cleared; attempt++) {
      const b = Battle.create(ENCOUNTERS[room], seed * 1000 + i * 10 + attempt, 'normal', loadouts, { level, affixes });
      b.start();
      for (let g = 0; g < 300 && b.s.outcome === 'ongoing'; g++) playHeroTurn(b);
      turns += roomTurns(b.s);
      downs += b.s.downs;
      if (b.s.outcome === 'victory') cleared = true;
      else { wipes++; turns += DUNGEON.wipePenalty; }
    }
    if (!cleared) return { completed: false, turns, wipes, downs };
  }
  return { completed: true, turns, wipes, downs };
}
