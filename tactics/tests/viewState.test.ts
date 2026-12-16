import { describe, expect, it } from 'vitest';
import { ENCOUNTERS } from '../data/encounters';
import { Battle } from '../engine/battle';
import type { BattleState } from '../engine/types';
import { applyEvent } from '../render/viewState';
import { playHeroTurn } from '../sim/bot';
import { loadoutsFor } from '../sim/simulate';

const summary = (s: BattleState) => ({
  units: s.units.map(u => ({ id: u.id, hp: u.hp, pos: u.pos, state: u.state, cast: u.cast?.abilityId ?? null, st: u.statuses.map(x => x.id).sort(), res: u.resource?.cur, rup: u.rupture?.cur })),
  zones: s.zones.map(z => z.id),
  momentum: s.momentum,
  outcome: s.outcome,
});

describe("état affiché pendant les animations", () => {
  it('rejoue les événements jusqu’à retrouver exactement l’état du moteur', () => {
    for (const [id, tal] of [['avantPoste', undefined], ['gardienne', undefined], ['avantPoste', 0], ['avantPoste', 1]] as const) {
      const b = Battle.create(ENCOUNTERS[id], 5, 'normal', loadoutsFor(tal));
      let before = structuredClone(b.s);
      let ev = b.start();
      for (let guard = 0; guard < 200; guard++) {
        const view = structuredClone(before);
        for (const e of ev) applyEvent(view, e, b.s);
        expect(summary(view)).toEqual(summary(b.s));
        if (b.s.outcome !== 'ongoing') break;
        before = structuredClone(b.s);
        ev = playHeroTurn(b);
      }
    }
  }, 60_000);
});
