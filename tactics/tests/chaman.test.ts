import { describe, expect, it } from 'vitest';
import { ENCOUNTERS } from '../data/encounters';
import { defaultLoadout } from '../data/items';
import { Battle } from '../engine/battle';
import type { BattleEvent, EncounterDef, HeroLoadout, Pos } from '../engine/types';
import { Meter } from '../render/meter';
import { playHeroTurn } from '../sim/bot';
import { loadoutsFor } from '../sim/simulate';

function arena(heroes: Record<string, Pos>, enemies: { kind: string; pos: Pos }[], talents: string[] = []): Battle {
  const enc: EncounterDef = { id: 'test', name: 'Test', subtitle: '', width: 8, height: 8, map: Array(8).fill('........'), heroes, enemies, summonPoints: [{ x: 0, y: 0 }] };
  const lo: Record<string, HeroLoadout> = { chaman: { ...defaultLoadout('chaman'), talents } };
  return Battle.create(enc, 42, 'heroique', lo);
}
const act = (b: Battle, id: string) => { const u = b.unit(id)!; b.s.currentId = u.id; u.actions = 1; u.moved = false; return u; };
const use = (b: Battle, id: string, ab: string, target: Pos) => { act(b, id); return b.useAbility(ab, target); };
const startTurn = (b: Battle, id: string) => (b as unknown as { startTurn(u: unknown): boolean }).startTurn(b.unit(id));

describe('Chaman des Marées', () => {
  it('Totem guérisseur : pulse au début du tour (soin autour, +1 Flux), 3 tours puis disparaît', () => {
    const b = arena({ chaman: { x: 1, y: 2 }, guerrier: { x: 3, y: 3 } }, [{ kind: 'brute', pos: { x: 7, y: 7 } }]);
    const g = b.unit('guerrier')!;
    g.hp = 100;
    use(b, 'chaman', 'totemSoin', { x: 2, y: 2 });
    const tm = b.totemsOf(b.unit('chaman')!)[0];
    expect(tm.pos).toEqual({ x: 2, y: 2 });
    expect(b.isValidTarget(b.unit('guerrier')!, 'heurt', tm.pos)).toBe(false);
    startTurn(b, 'chaman');
    expect(g.hp).toBeGreaterThan(100);
    expect(b.unit('chaman')!.resource!.cur).toBe(1);
    startTurn(b, 'chaman'); startTurn(b, 'chaman');
    expect(tm.state).toBe('dead');
    expect(b.unit('chaman')!.resource!.cur).toBe(3);
  });

  it('Totem d’entrave : Ralenti puis Gelé ; un seul totem de chaque type', () => {
    const b = arena({ chaman: { x: 1, y: 2 } }, [{ kind: 'brute', pos: { x: 3, y: 3 } }]);
    use(b, 'chaman', 'totemEntrave', { x: 2, y: 2 });
    const e = b.unit('brute-1')!;
    startTurn(b, 'chaman');
    expect(b.has(e, 'ralenti')).toBe(true);
    startTurn(b, 'chaman');
    expect(b.has(e, 'gele')).toBe(true);
    b.unit('chaman')!.cooldowns = {};
    use(b, 'chaman', 'totemEntrave', { x: 1, y: 2 });
    expect(b.totemsOf(b.unit('chaman')!)).toHaveLength(1);
  });

  it('Horion fait pulser les totems proches de la cible', () => {
    const b = arena({ chaman: { x: 1, y: 2 } }, [{ kind: 'brute', pos: { x: 3, y: 3 } }]);
    use(b, 'chaman', 'totemEntrave', { x: 3, y: 2 });
    use(b, 'chaman', 'horion', { x: 3, y: 3 });
    expect(b.has(b.unit('brute-1')!, 'ralenti')).toBe(true);
    expect(b.unit('chaman')!.resource!.cur).toBe(1);
  });

  it('Chaîne de soins rebondit sur les alliés proches, en perdant 15 % par rebond', () => {
    const b = arena({ chaman: { x: 1, y: 2 }, guerrier: { x: 3, y: 3 }, voleur: { x: 3, y: 5 }, mage: { x: 7, y: 0 } }, [{ kind: 'brute', pos: { x: 7, y: 7 } }]);
    for (const id of ['guerrier', 'voleur', 'mage']) b.unit(id)!.hp = 50;
    b.unit('chaman')!.resource!.cur = 3;
    use(b, 'chaman', 'chaineSoins', { x: 3, y: 3 });
    const gain = (id: string) => b.unit(id)!.hp - 50;
    expect(gain('voleur')).toBeGreaterThan(0);
    expect(gain('voleur') / gain('guerrier')).toBeCloseTo(0.85, 1);
    expect(gain('mage')).toBe(0);
  });

  it('Reflux : 2 pulsations immédiates puis le totem disparaît (Reflux chargé : 1 pulsation, +2 Flux)', () => {
    for (const [tal, flux] of [[[], 2], [['refluxCharge'], 3]] as const) {
      const b = arena({ chaman: { x: 1, y: 2 } }, [{ kind: 'brute', pos: { x: 7, y: 7 } }], [...tal]);
      use(b, 'chaman', 'totemSoin', { x: 2, y: 2 });
      const tm = b.totemsOf(b.unit('chaman')!)[0];
      use(b, 'chaman', 'reflux', tm.pos);
      expect(tm.state).toBe('dead');
      expect(b.unit('chaman')!.resource!.cur).toBe(flux);
    }
  });

  it('Totem salvateur : un totem apparaît à côté d’un allié qui passe sous 30 %', () => {
    const b = arena({ chaman: { x: 1, y: 2 }, guerrier: { x: 3, y: 3 } }, [{ kind: 'brute', pos: { x: 4, y: 3 } }]);
    act(b, 'chaman');
    expect(b.armReaction('totemSalvateur')).toBe(true);
    const g = b.unit('guerrier')!;
    b.hit(b.unit('brute-1')!, g, 0, { raw: g.hp - 20 });
    const tm = b.totemsOf(b.unit('chaman')!)[0];
    expect(tm?.kind).toBe('totemSoin');
    expect(Math.abs(tm.pos.x - g.pos.x) + Math.abs(tm.pos.y - g.pos.y)).toBe(1);
    expect(b.unit('chaman')!.cooldowns.totemSalvateur).toBe(5);
  });

  it('Totem de pierre : −15 % de dégâts près du totem guérisseur', () => {
    const dmg = (tal: string[]) => {
      const b = arena({ chaman: { x: 1, y: 2 }, guerrier: { x: 3, y: 3 } }, [{ kind: 'brute', pos: { x: 4, y: 3 } }], tal);
      use(b, 'chaman', 'totemSoin', { x: 2, y: 3 });
      return b.hit(b.unit('brute-1')!, b.unit('guerrier')!, 1, { noCrit: true });
    };
    expect(dmg(['totemPierre']) / dmg([])).toBeCloseTo(0.85, 1);
  });

  it('l’IA ennemie ignore les totems ; ils ne comptent pas pour la défaite', () => {
    const b = arena({ chaman: { x: 1, y: 2 } }, [{ kind: 'brute', pos: { x: 7, y: 7 } }]);
    use(b, 'chaman', 'totemSoin', { x: 1, y: 1 });
    b.hit(b.unit('brute-1')!, b.unit('chaman')!, 0, { raw: 9999 });
    expect(b.s.units.find(u => u.id === 'chaman')!.state).toBe('downed');
    expect(b.heroes()).toHaveLength(0);
  });

  it('les combats avec le Chaman se terminent, et le compteur attribue tout', () => {
    const party = ['guerrier', 'chaman', 'chasseur', 'mage'];
    for (const id of Object.keys(ENCOUNTERS)) for (const t of [0, 1] as const) {
      const b = Battle.create(ENCOUNTERS[id], 5, 'heroique', loadoutsFor(t), undefined, party);
      const ev: BattleEvent[] = [...b.start()];
      for (let g = 0; g < 300 && b.s.outcome === 'ongoing'; g++) ev.push(...playHeroTurn(b));
      expect(b.s.outcome).not.toBe('ongoing');
      const m = new Meter();
      for (const e of ev) m.push(e, x => b.unit(x));
      for (const mode of ['degats', 'soins', 'subis'] as const) for (const r of m.rows(mode)) {
        expect(Object.keys(r.by)).not.toContain('autre');
        expect(b.unit(r.id)?.pet).toBeFalsy();
      }
    }
  }, 120_000);
});
