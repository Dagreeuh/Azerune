// Joue un combat complet avec le pilote automatique.
import { ENCOUNTERS } from '../data/encounters';
import { BOT_SCALE } from '../data/economy';
import { botItems, defaultLoadout } from '../data/items';
import { TALENTS } from '../data/talents';
import { Battle } from '../engine/battle';
import type { Difficulty, HeroLoadout } from '../engine/types';
import { playHeroTurn } from './bot';

/**
 * `talents` : aucun, la colonne A (0) ou B (1) de chaque rang, ou un choix par héros (« abb »).
 * `main` : classe du champion ; les autres héros sont alors des bots (équipement standard, statistiques −10 %).
 */
export function loadoutsFor(talents?: 0 | 1 | Record<string, string>, main?: string): Record<string, HeroLoadout> {
  const out: Record<string, HeroLoadout> = {};
  for (const k of Object.keys(TALENTS)) {
    const lo = defaultLoadout(k);
    if (talents !== undefined) {
      const choice = typeof talents === 'number' ? String(talents ? 'b' : 'a').repeat(3) : talents[k] ?? '';
      lo.talents = TALENTS[k].map((rank, i) => (choice[i] === 'b' ? rank[1] : choice[i] === 'a' ? rank[0] : null)?.id).filter((x): x is string => !!x);
    }
    if (main && k !== main) { lo.items = botItems(k, 100); lo.scale = BOT_SCALE; }
    out[k] = lo;
  }
  return out;
}

export function simulate(encounterId: string, seed: number, difficulty: Difficulty = 'heroique', talents?: 0 | 1 | Record<string, string>, party?: string[], main?: string) {
  const b = Battle.create(ENCOUNTERS[encounterId], seed, difficulty, loadoutsFor(talents, main), undefined, party);
  b.start();
  let guard = 0;
  while (b.s.outcome === 'ongoing' && guard++ < 300) playHeroTurn(b);
  return {
    outcome: b.s.outcome,
    turns: b.s.turn,
    heroesStanding: b.heroes().length,
    priestMana: b.unit('pretre')?.resource?.cur ?? 0,
    heroHp: b.s.units.filter(u => u.team === 'hero').map(u => `${u.name} ${u.hp}/${u.maxHp}`),
  };
}
