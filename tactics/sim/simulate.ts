// Joue un combat complet avec le pilote automatique.
import { ENCOUNTERS } from '../data/encounters';
import { Battle } from '../engine/battle';
import type { Difficulty } from '../engine/types';
import { playHeroTurn } from './bot';

export function simulate(encounterId: string, seed: number, difficulty: Difficulty = 'heroique') {
  const b = Battle.create(ENCOUNTERS[encounterId], seed, difficulty);
  b.start();
  let guard = 0;
  while (b.s.outcome === 'ongoing' && guard++ < 300) playHeroTurn(b);
  return {
    outcome: b.s.outcome,
    turns: b.s.turn,
    heroesStanding: b.alive('hero').length,
    priestMana: b.unit('pretre')?.resource?.cur ?? 0,
    heroHp: b.s.units.filter(u => u.team === 'hero').map(u => `${u.name} ${u.hp}/${u.maxHp}`),
  };
}

