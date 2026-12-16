import { describe, expect, it } from 'vitest';
import { Battle } from '../engine/battle';
import type { EncounterDef, HeroLoadout, Pos } from '../engine/types';
import { STARTER, defaultLoadout, makeItem, rollLoot } from '../data/items';
import { TALENTS } from '../data/talents';
import { TEMPLATES } from '../data/units';

function arena(heroes: Record<string, Pos>, enemies: { kind: string; pos: Pos }[], lo: Record<string, Partial<HeroLoadout>> = {}): Battle {
  const enc: EncounterDef = {
    id: 'test', name: 'Test', subtitle: '', width: 8, height: 8,
    map: Array(8).fill('........'), heroes, enemies, summonPoints: [{ x: 0, y: 0 }],
  };
  const loadouts = Object.fromEntries(Object.entries(lo).map(([k, v]) => [k, { ...defaultLoadout(k), ...v }]));
  return Battle.create(enc, 42, 'heroique', loadouts);
}
const act = (b: Battle, id: string) => { const u = b.unit(id)!; b.s.currentId = u.id; u.actions = 1; return u; };

describe('équipement', () => {
  it("l'équipement de départ redonne les statistiques du prototype", () => {
    const b = arena({ guerrier: { x: 0, y: 0 }, voleur: { x: 1, y: 0 } }, [{ kind: 'brute', pos: { x: 5, y: 5 } }]);
    const g = b.unit('guerrier')!;
    expect([g.maxHp, g.power, g.armor, g.crit, g.haste, g.mastery, g.versa]).toEqual([460, 80, 0.35, 10, 0, 20, 10]);
    const v = b.unit('voleur')!;
    expect([v.maxHp, v.power, v.crit, v.haste, v.mastery, v.versa]).toEqual([300, 100, 25, 10, 15, 5]);
  });

  it('un meilleur objet augmente les statistiques', () => {
    const r = () => 0.5;
    const weapon = makeItem('mage', 'arme', 115, 'rare', r);
    expect(weapon.power).toBeGreaterThan(STARTER.mage[0].power!);
    const b = arena({ mage: { x: 0, y: 0 } }, [{ kind: 'brute', pos: { x: 5, y: 5 } }], { mage: { items: [weapon, ...STARTER.mage.slice(1)] } });
    expect(b.unit('mage')!.power).toBe(TEMPLATES.mage.power + weapon.power!);
  });

  it('le butin respecte le niveau, le nombre et la première légendaire garantie', () => {
    let seed = 1;
    const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const ctx = { classes: ['guerrier', 'pretre', 'voleur', 'mage'], ownedLegendaries: [], firstHeroicBoss: true };
    const loot = rollLoot('gardienne', 'heroique', ctx, r);
    expect(loot).toHaveLength(2);
    expect(loot[0].rarity).toBe('legendaire');
    expect(loot.every(i => i.ilvl === 115)).toBe(true);
    const trash = rollLoot('avantPoste', 'normal', { ...ctx, firstHeroicBoss: false }, r);
    expect(trash).toHaveLength(1);
    expect(trash[0].rarity).not.toBe('legendaire');
  });
});

describe('talents', () => {
  it('chaque spé a 3 rangs de 2 talents', () => {
    for (const k of ['guerrier', 'pretre', 'voleur', 'mage']) {
      expect(TALENTS[k]).toHaveLength(3);
      for (const rank of TALENTS[k]) expect(rank).toHaveLength(2);
    }
  });

  it('Brise-armure affûté coûte 1 Rage', () => {
    const b = arena({ guerrier: { x: 0, y: 0 } }, [{ kind: 'brute', pos: { x: 1, y: 0 } }], { guerrier: { talents: ['briseAffute'] } });
    const g = act(b, 'guerrier');
    g.resource!.cur = 1;
    expect(b.canUse(g, 'brise').ok).toBe(true);
    b.useAbility('brise', { x: 1, y: 0 });
    expect(g.resource!.cur).toBe(0);
  });

  it('Tempête instantanée frappe tout de suite', () => {
    const b = arena({ mage: { x: 0, y: 0 } }, [{ kind: 'brute', pos: { x: 4, y: 0 } }], { mage: { talents: ['tempeteInstantanee'] } });
    const m = act(b, 'mage');
    m.resource!.cur = 4;
    const ev = b.useAbility('tempete', { x: 4, y: 0 });
    expect(m.cast).toBeNull();
    expect(ev.some(e => e.t === 'damage' && e.targetId === 'brute-1')).toBe(true);
    expect(m.resource!.cur).toBe(0);
  });

  it('Concentration profonde monte le maximum à 7', () => {
    const b = arena({ mage: { x: 0, y: 0 } }, [{ kind: 'brute', pos: { x: 5, y: 5 } }], { mage: { talents: ['concentrationProfonde'] } });
    expect(b.unit('mage')!.resource!.max).toBe(7);
  });

  it('Onde repoussante repousse les ennemis', () => {
    const b = arena({ mage: { x: 3, y: 3 } }, [{ kind: 'brute', pos: { x: 4, y: 3 } }], { mage: { talents: ['ondeRepoussante'] } });
    act(b, 'mage');
    b.useAbility('onde', { x: 3, y: 3 });
    expect(b.unit('brute-1')!.pos).toEqual({ x: 5, y: 3 });
  });

  it('Exécution en chaîne rend un déplacement et des points de combo', () => {
    const b = arena({ voleur: { x: 0, y: 0 } }, [{ kind: 'pyromancien', pos: { x: 1, y: 0 } }, { kind: 'brute', pos: { x: 6, y: 6 } }], { voleur: { talents: ['executionChaine'] } });
    const v = act(b, 'voleur');
    v.moved = true;
    v.resource!.cur = 5;
    b.unit('pyromancien-1')!.hp = 10;
    b.useAbility('execution', { x: 1, y: 0 });
    expect(b.unit('pyromancien-1')!.state).toBe('dead');
    expect(v.moved).toBe(false);
    expect(v.resource!.cur).toBe(2);
  });

  it('Rempart vengeur riposte au contact', () => {
    const b = arena({ guerrier: { x: 0, y: 0 } }, [{ kind: 'brute', pos: { x: 1, y: 0 } }], { guerrier: { talents: ['rempartVengeur'] } });
    const g = b.unit('guerrier')!;
    b.addStatus(g, 'rempart', 2);
    const brute = b.unit('brute-1')!;
    const hp = brute.hp;
    b.hit(brute, g, 1);
    expect(brute.hp).toBeLessThan(hp);
  });

  it('Égide éclatante blesse les ennemis adjacents quand elle se brise', () => {
    const b = arena({ pretre: { x: 0, y: 0 }, guerrier: { x: 3, y: 3 } }, [{ kind: 'brute', pos: { x: 4, y: 3 } }], { pretre: { talents: ['egideEclatante'] } });
    const p = b.unit('pretre')!;
    const g = b.unit('guerrier')!;
    b.shield(p, g, 50);
    const brute = b.unit('brute-1')!;
    const hp = brute.hp;
    b.hit(null, g, 0, { raw: 200 });
    expect(b.has(g, 'protege')).toBe(false);
    expect(brute.hp).toBeLessThan(hp);
  });

  it('les combats restent jouables avec tous les talents', async () => {
    const { simulate } = await import('../sim/simulate');
    for (const pick of [0, 1] as const) {
      const r = simulate('avantPoste', 3, 'heroique', pick);
      expect(['victory', 'defeat']).toContain(r.outcome);
    }
  }, 60_000);
});
