// Joue un combat complet avec le pilote automatique.
import { ENCOUNTERS } from '../data/encounters';
import { Battle } from '../engine/battle';
import { playHeroTurn } from './bot';

export function simulate(encounterId: string, seed: number) {
  const b = Battle.create(ENCOUNTERS[encounterId], seed);
  b.start();
  let guard = 0;
  while (b.s.outcome === 'ongoing' && guard++ < 300) playHeroTurn(b);
  return {
    outcome: b.s.outcome,
    turns: b.s.turn,
    heroesStanding: b.alive('hero').length,
    heroHp: b.s.units.filter(u => u.team === 'hero').map(u => `${u.name} ${u.hp}/${u.maxHp}`),
  };
}

