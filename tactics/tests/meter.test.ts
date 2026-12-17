import { describe, expect, it } from 'vitest';
import { ENCOUNTERS } from '../data/encounters';
import { Battle } from '../engine/battle';
import type { BattleEvent } from '../engine/types';
import { Meter } from '../render/meter';
import { playHeroTurn } from '../sim/bot';
import { loadoutsFor } from '../sim/simulate';

describe('compteur de dégâts', () => {
  it('attribue chaque dégât et chaque soin des héros à une capacité', () => {
    for (const [id, tal] of [['avantPoste', 0], ['gardienne', 1]] as const) {
      const b = Battle.create(ENCOUNTERS[id], 7, 'normal', loadoutsFor(tal));
      const all: BattleEvent[] = [...b.start()];
      for (let g = 0; g < 300 && b.s.outcome === 'ongoing'; g++) all.push(...playHeroTurn(b));
      const m = new Meter();
      for (const e of all) m.push(e, uid => b.unit(uid));
      const hero = (uid?: string | null) => !!uid && b.unit(uid)?.team === 'hero';
      const dealt = all.filter(e => e.t === 'damage' && hero(e.sourceId) && !hero(e.targetId))
        .reduce((a, e) => a + (e.t === 'damage' ? e.amount + e.absorbed : 0), 0);
      expect(m.rows('degats').reduce((a, r) => a + r.total, 0)).toBe(dealt);
      for (const mode of ['degats', 'soins'] as const) {
        for (const r of m.rows(mode)) expect(Object.keys(r.by)).not.toContain('autre');
      }
      expect(m.rows('soins').length).toBeGreaterThan(0);
      expect(m.rows('subis').length).toBeGreaterThan(0);
    }
  }, 60_000);
});
