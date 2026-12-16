import { describe, expect, it } from 'vitest';
import { ENCOUNTERS } from '../data/encounters';
import { defaultLoadout } from '../data/items';
import { Battle, heroPlacement } from '../engine/battle';
import type { BattleEvent, EncounterDef, HeroLoadout, Pos } from '../engine/types';
import { Meter } from '../render/meter';
import { playHeroTurn } from '../sim/bot';
import { loadoutsFor } from '../sim/simulate';

function arena(heroes: Record<string, Pos>, enemies: { kind: string; pos: Pos }[], talents: string[] = [], map?: string[]): Battle {
  const enc: EncounterDef = {
    id: 'test', name: 'Test', subtitle: '', width: 8, height: 8,
    map: map ?? Array(8).fill('........'), heroes, enemies, summonPoints: [{ x: 0, y: 0 }],
  };
  const lo: Record<string, HeroLoadout> = { chasseur: { ...defaultLoadout('chasseur'), talents } };
  return Battle.create(enc, 42, 'heroique', lo);
}
const act = (b: Battle, id: string) => { const u = b.unit(id)!; b.s.currentId = u.id; u.actions = 1; u.moved = false; return u; };
const use = (b: Battle, id: string, ab: string, target: Pos) => { act(b, id); return b.useAbility(ab, target); };

describe('Chasseur de Survie', () => {
  it('Traque : +1 quand la portée change, rien en restant à la même portée', () => {
    const b = arena({ chasseur: { x: 2, y: 2 } }, [{ kind: 'brute', pos: { x: 3, y: 2 } }]);
    const c = b.unit('chasseur')!;
    use(b, 'chasseur', 'taillade', { x: 3, y: 2 });
    expect(c.resource!.cur).toBe(0);
    use(b, 'chasseur', 'taillade', { x: 3, y: 2 });
    expect(c.resource!.cur).toBe(0);
    use(b, 'chasseur', 'tirVise', { x: 3, y: 2 });
    expect(c.resource!.cur).toBe(1);
    use(b, 'chasseur', 'taillade', { x: 3, y: 2 });
    expect(c.resource!.cur).toBe(2);
  });

  it('Rythme effréné : +2 par changement, remis à 0 en restant à la même portée', () => {
    const b = arena({ chasseur: { x: 2, y: 2 } }, [{ kind: 'brute', pos: { x: 3, y: 2 } }], ['rythmeEffrene']);
    const c = b.unit('chasseur')!;
    use(b, 'chasseur', 'tirVise', { x: 3, y: 2 });
    use(b, 'chasseur', 'taillade', { x: 3, y: 2 });
    expect(c.resource!.cur).toBe(2);
    use(b, 'chasseur', 'taillade', { x: 3, y: 2 });
    expect(c.resource!.cur).toBe(0);
  });

  it('Harpon : dégâts puis projection au contact, sans consommer le déplacement', () => {
    const b = arena({ chasseur: { x: 0, y: 2 } }, [{ kind: 'brute', pos: { x: 4, y: 2 } }]);
    const c = b.unit('chasseur')!;
    const e = b.unit('brute-1')!;
    const hp = e.hp;
    use(b, 'chasseur', 'harpon', e.pos);
    expect(e.hp).toBeLessThan(hp);
    expect(Math.abs(c.pos.x - e.pos.x) + Math.abs(c.pos.y - e.pos.y)).toBe(1);
    expect(c.moved).toBe(false);
  });

  it('Piège de glace : l’ennemi s’arrête dessus et est Gelé ; sur un boss, Rupture', () => {
    const b = arena({ chasseur: { x: 0, y: 2 } }, [{ kind: 'brute', pos: { x: 5, y: 2 } }]);
    use(b, 'chasseur', 'piegeGlace', { x: 3, y: 2 });
    const e = b.unit('brute-1')!;
    b.s.currentId = e.id;
    b.moveUnit(e, [{ x: 5, y: 2 }, { x: 4, y: 2 }, { x: 3, y: 2 }, { x: 2, y: 2 }]);
    expect(e.pos).toEqual({ x: 3, y: 2 });
    expect(b.has(e, 'gele')).toBe(true);
    expect(b.s.zones.some(z => z.kind === 'piege')).toBe(false);

    const g = arena({ chasseur: { x: 0, y: 2 } }, [{ kind: 'gardienne', pos: { x: 5, y: 2 } }]);
    use(g, 'chasseur', 'piegeGlace', { x: 3, y: 2 });
    const boss = g.unit('gardienne-1')!;
    g.moveUnit(boss, [{ x: 5, y: 2 }, { x: 4, y: 2 }, { x: 3, y: 2 }]);
    expect(boss.rupture!.cur).toBe(40);
    expect(g.has(boss, 'gele')).toBe(false);
  });

  it('2 pièges au maximum (1 avec Piège en filet)', () => {
    const b = arena({ chasseur: { x: 0, y: 0 } }, [{ kind: 'brute', pos: { x: 7, y: 7 } }]);
    for (const x of [1, 2, 3]) { b.unit('chasseur')!.cooldowns = {}; use(b, 'chasseur', 'piegeGlace', { x, y: 1 }); }
    expect(b.s.zones.filter(z => z.kind === 'piege').map(z => z.cells[0].x)).toEqual([2, 3]);
    const f = arena({ chasseur: { x: 0, y: 0 } }, [{ kind: 'brute', pos: { x: 7, y: 7 } }], ['piegeFilet']);
    for (const x of [1, 2]) { f.unit('chasseur')!.cooldowns = {}; use(f, 'chasseur', 'piegeGlace', { x, y: 1 }); }
    expect(f.s.zones.filter(z => z.kind === 'piege')).toHaveLength(1);
  });

  it('le Fauve suit la dernière cible ; sa morsure après un tir donne de la Traque', () => {
    const b = arena({ chasseur: { x: 0, y: 2 } }, [{ kind: 'brute', pos: { x: 4, y: 2 } }]);
    const c = b.unit('chasseur')!;
    const f = b.unit(c.petId)!;
    expect(f.pet).toBe(true);
    expect(b.s.units.filter(u => u.team === 'hero')).toHaveLength(2);
    use(b, 'chasseur', 'tirVise', { x: 4, y: 2 });
    const e = b.unit('brute-1')!;
    const hp = e.hp;
    (b as unknown as { petTurn(u: unknown): void }).petTurn(c);
    expect(Math.abs(f.pos.x - e.pos.x) + Math.abs(f.pos.y - e.pos.y)).toBe(1);
    expect(e.hp).toBeLessThan(hp);
    expect(c.resource!.cur).toBe(1);
  });

  it('le Fauve tombé revient après 3 tours, sans compter comme héros à terre', () => {
    const b = arena({ chasseur: { x: 0, y: 2 } }, [{ kind: 'brute', pos: { x: 6, y: 6 } }]);
    const c = b.unit('chasseur')!;
    const f = b.unit(c.petId)!;
    b.hit(b.unit('brute-1')!, f, 0, { raw: 9999 });
    expect(f.state).toBe('dead');
    expect(b.s.downs).toBe(0);
    expect(b.s.outcome).toBe('ongoing');
    const turn = (b as unknown as { petTurn(u: unknown): void });
    turn.petTurn(c); turn.petTurn(c);
    expect(f.state).toBe('dead');
    turn.petTurn(c);
    expect(f.state).toBe('alive');
    expect(f.hp).toBe(f.maxHp);
  });

  it('Ordre : garder est gratuit et se retire sur le même allié', () => {
    const b = arena({ chasseur: { x: 0, y: 2 }, pretre: { x: 0, y: 5 } }, [{ kind: 'brute', pos: { x: 6, y: 6 } }]);
    const c = act(b, 'chasseur');
    b.useAbility('ordreGarde', { x: 0, y: 5 });
    expect(c.actions).toBe(1);
    expect(b.has(b.unit('pretre')!, 'veille')).toBe(true);
    b.useAbility('ordreGarde', { x: 0, y: 5 });
    expect(b.has(b.unit('pretre')!, 'veille')).toBe(false);
  });

  it('Fauve gardien : le Fauve au contact encaisse la moitié des dégâts', () => {
    const b = arena({ chasseur: { x: 0, y: 0 }, pretre: { x: 4, y: 4 } }, [{ kind: 'brute', pos: { x: 7, y: 7 } }], ['fauveGardien']);
    const c = b.unit('chasseur')!;
    const f = b.unit(c.petId)!;
    f.pos = { x: 4, y: 3 };
    act(b, 'chasseur');
    b.useAbility('ordreGarde', { x: 4, y: 4 });
    const p = b.unit('pretre')!;
    const brute = b.unit('brute-1')!;
    const ref = arena({ pretre: { x: 4, y: 4 } }, [{ kind: 'brute', pos: { x: 7, y: 7 } }]);
    const full = ref.hit(ref.unit('brute-1')!, ref.unit('pretre')!, 1, { noCrit: true });
    const taken = b.hit(brute, p, 1, { noCrit: true });
    expect(taken).toBeLessThan(full * 0.6);
    expect(f.hp).toBeLessThan(f.maxHp);
  });

  it('Bond arrière : recule de 2 cases après le coup et ralentit l’attaquant', () => {
    const b = arena({ chasseur: { x: 3, y: 3 } }, [{ kind: 'brute', pos: { x: 4, y: 3 } }]);
    const c = act(b, 'chasseur');
    expect(b.armReaction('bondArriere')).toBe(true);
    const brute = b.unit('brute-1')!;
    b.enemyAttack(brute, { id: 'coup', name: 'Coup', desc: '', tier: 'N', range: 1, target: 'enemy', melee: true, icon: '' }, c, 1);
    expect(Math.abs(c.pos.x - brute.pos.x) + Math.abs(c.pos.y - brute.pos.y)).toBe(3);
    expect(b.has(brute, 'ralenti')).toBe(true);
  });

  it('Tir de couverture : un ennemi qui arrive au contact d’un allié est touché', () => {
    const b = arena({ chasseur: { x: 1, y: 3 }, pretre: { x: 3, y: 3 } }, [{ kind: 'brute', pos: { x: 6, y: 3 } }]);
    act(b, 'chasseur');
    b.armReaction('tirCouverture');
    const brute = b.unit('brute-1')!;
    const hp = brute.hp;
    b.moveUnit(brute, [{ x: 6, y: 3 }, { x: 5, y: 3 }, { x: 4, y: 3 }]);
    expect(brute.hp).toBeLessThan(hp);
    expect(b.unit('chasseur')!.armed).toBeNull();
  });

  it('Mise à mort et Tourbillon modifient l’Assaut sauvage', () => {
    const mk = (t: string[]) => {
      const b = arena({ chasseur: { x: 3, y: 3 } }, [{ kind: 'brute', pos: { x: 4, y: 3 } }, { kind: 'brute', pos: { x: 2, y: 3 } }], t);
      b.unit('chasseur')!.resource!.cur = 5;
      b.addStatus(b.unit('brute-1')!, 'saignement', 3, { value: 1, stacks: 1 });
      b.unit('chasseur')!.aiState.lastRange = 1;
      use(b, 'chasseur', 'assautSauvage', { x: 4, y: 3 });
      return [b.unit('brute-1')!.maxHp - b.unit('brute-1')!.hp, b.unit('brute-2')!.maxHp - b.unit('brute-2')!.hp, b.unit('chasseur')!.resource!.cur];
    };
    const [base, side] = mk([]);
    const [mort, , left] = mk(['miseAMort']);
    const [tour, tourSide] = mk(['tourbillon']);
    expect(side).toBe(0);
    expect(mort / base).toBeCloseTo(2 / 1.5, 1);
    expect(left).toBe(1);
    expect(tourSide).toBeGreaterThan(0);
    expect(tour).toBeLessThan(base);
  });

  it('le Chasseur prend la place du Voleur', () => {
    const p = heroPlacement(ENCOUNTERS.avantPoste, ['guerrier', 'pretre', 'chasseur', 'mage']);
    expect(Object.fromEntries(p).chasseur).toEqual(ENCOUNTERS.avantPoste.heroes.voleur);
  });

  it('les combats avec le Chasseur se terminent, et le compteur attribue tout', () => {
    const party = ['guerrier', 'pretre', 'chasseur', 'mage'];
    for (const id of Object.keys(ENCOUNTERS)) for (const t of [0, 1] as const) {
      const b = Battle.create(ENCOUNTERS[id], 3, 'heroique', loadoutsFor(t), undefined, party);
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
