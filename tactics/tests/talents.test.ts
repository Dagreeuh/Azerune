import { describe, expect, it } from 'vitest';
import { ABILITIES } from '../data/abilities';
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

  it('Brise-crâne : plus de dégâts et de Rupture, mais coûte 3 Rage', () => {
    const b = arena({ guerrier: { x: 0, y: 0 } }, [{ kind: 'gardienne', pos: { x: 1, y: 0 } }], { guerrier: { talents: ['briseCrane'] } });
    const g = act(b, 'guerrier');
    g.resource!.cur = 2;
    expect(b.canUse(g, 'brise').ok).toBe(false);
    g.resource!.cur = 3;
    b.useAbility('brise', { x: 1, y: 0 });
    expect(b.unit('gardienne-1')!.rupture!.cur).toBe(20);
  });

  it('Colère contenue : Rage max 7, mais seulement sur les coups au corps à corps', () => {
    const b = arena({ guerrier: { x: 0, y: 0 } }, [{ kind: 'brute', pos: { x: 1, y: 0 } }], { guerrier: { talents: ['colereContenue'] } });
    const g = b.unit('guerrier')!;
    const brute = b.unit('brute-1')!;
    expect(g.resource!.max).toBe(7);
    b.hit(brute, g, 0.1);
    expect(g.resource!.cur).toBe(0);
    b.hit(brute, g, 0.1, { melee: true });
    expect(g.resource!.cur).toBe(1);
  });

  it('Sang chaud : Heurt donne de la Rage, mais max 3', () => {
    const b = arena({ guerrier: { x: 0, y: 0 } }, [{ kind: 'brute', pos: { x: 1, y: 0 } }], { guerrier: { talents: ['sangChaud'] } });
    const g = act(b, 'guerrier');
    expect(g.resource!.max).toBe(3);
    b.useAbility('heurt', { x: 1, y: 0 });
    expect(g.resource!.cur).toBe(1);
  });

  it('Rempart vengeur : riposte, mais Rempart réduit moins les dégâts', () => {
    const dmg = (talents: string[]) => {
      const b = arena({ guerrier: { x: 0, y: 0 } }, [{ kind: 'brute', pos: { x: 1, y: 0 } }], { guerrier: { talents } });
      const g = b.unit('guerrier')!;
      b.addStatus(g, 'rempart', 2);
      const brute = b.unit('brute-1')!;
      const hp = brute.hp;
      const taken = b.hit(brute, g, 1, { noCrit: true });
      return { taken, riposte: brute.hp < hp };
    };
    const base = dmg([]);
    const veng = dmg(['rempartVengeur']);
    expect(base.riposte).toBe(false);
    expect(veng.riposte).toBe(true);
    expect(veng.taken).toBeGreaterThan(base.taken);
  });

  it('Ferveur : Sentence rend de la Mana, mais l’Égide n’en rend plus', () => {
    const b = arena({ pretre: { x: 0, y: 0 }, guerrier: { x: 1, y: 1 } }, [{ kind: 'brute', pos: { x: 3, y: 0 } }], { pretre: { talents: ['ferveur'] } });
    const p = act(b, 'pretre');
    p.resource!.cur = 50;
    b.useAbility('sentence', { x: 3, y: 0 });
    expect(p.resource!.cur).toBe(55);
    b.shield(p, b.unit('guerrier')!, 100);
    b.hit(null, b.unit('guerrier')!, 0, { raw: 80 });
    expect(p.resource!.cur).toBe(55);
  });

  it('Rempart de foi : Égide jusqu’à 100 % des PV, mais coûte 25 Mana', () => {
    const b = arena({ pretre: { x: 0, y: 0 }, guerrier: { x: 1, y: 0 } }, [{ kind: 'brute', pos: { x: 6, y: 6 } }], { pretre: { talents: ['rempartFoi'] } });
    const p = act(b, 'pretre');
    const g = b.unit('guerrier')!;
    expect(b.ab(p, 'egide').cost).toBe(25);
    for (let i = 0; i < 5; i++) b.shield(p, g, 200, 3, 1);
    expect(b.status(g, 'protege')!.value).toBe(g.maxHp);
  });

  it('Opportuniste : 3 points de combo de flanc, mais moins de dégâts hors flanc', () => {
    const run = (talents: string[], flank: boolean) => {
      const heroes: Record<string, Pos> = { voleur: { x: 2, y: 2 } };
      if (flank) heroes.guerrier = { x: 4, y: 2 };
      const b = arena(heroes, [{ kind: 'brute', pos: { x: 3, y: 2 } }], { voleur: { talents } });
      const v = act(b, 'voleur');
      const ev = b.useAbility('frappe', { x: 3, y: 2 });
      const d = ev.find(e => e.t === 'damage');
      return { cp: v.resource!.cur, dmg: d && d.t === 'damage' ? d.amount : 0 };
    };
    expect(run(['opportuniste'], true).cp).toBe(3);
    expect(run(['opportuniste'], false).dmg).toBeLessThan(run([], false).dmg);
  });

  it('Patience : 7 points de combo max, mais toujours 1 point par coup', () => {
    const b = arena({ voleur: { x: 2, y: 2 }, guerrier: { x: 4, y: 2 } }, [{ kind: 'brute', pos: { x: 3, y: 2 } }], { voleur: { talents: ['patience'] } });
    const v = act(b, 'voleur');
    expect(v.resource!.max).toBe(7);
    b.useAbility('frappe', { x: 3, y: 2 });
    expect(v.resource!.cur).toBe(1);
  });

  it('Assassinat : exige 5 points de combo et ajoute de la Rupture', () => {
    const b = arena({ voleur: { x: 0, y: 0 } }, [{ kind: 'gardienne', pos: { x: 1, y: 0 } }], { voleur: { talents: ['assassinat'] } });
    const v = act(b, 'voleur');
    v.resource!.cur = 4;
    expect(b.canUse(v, 'execution').ok).toBe(false);
    v.resource!.cur = 5;
    b.useAbility('execution', { x: 1, y: 0 });
    expect(b.unit('gardienne-1')!.rupture!.cur).toBe(25);
  });

  it('Pas de l’ombre : Glissement donne Esquive', () => {
    const b = arena({ voleur: { x: 0, y: 0 } }, [{ kind: 'brute', pos: { x: 3, y: 0 } }], { voleur: { talents: ['pasOmbre'] } });
    const v = act(b, 'voleur');
    expect(b.ab(v, 'glissement').tier).toBe('N');
    b.useAbility('glissement', { x: 3, y: 0 });
    expect(b.has(v, 'esquive')).toBe(true);
    const hp = v.hp;
    b.enemyAttack(b.unit('brute-1')!, ABILITIES.coup, v, 1);
    expect(v.hp).toBe(hp);
    expect(b.has(v, 'esquive')).toBe(false);
  });

  it('Ancrage : Concentration max 7, mais se déplacer en fait perdre 2', () => {
    const b = arena({ mage: { x: 0, y: 0 } }, [{ kind: 'brute', pos: { x: 6, y: 6 } }], { mage: { talents: ['ancrage'] } });
    const m = act(b, 'mage');
    expect(m.resource!.max).toBe(7);
    m.resource!.cur = 5;
    b.move({ x: 1, y: 0 });
    expect(m.resource!.cur).toBe(3);
  });

  it('Esprit vif : la Concentration monte après 1 case, mais max 4', () => {
    const b = arena({ mage: { x: 0, y: 0 } }, [{ kind: 'brute', pos: { x: 6, y: 6 } }], { mage: { talents: ['espritVif'] } });
    const m = act(b, 'mage');
    expect(m.resource!.max).toBe(4);
    m.resource!.cur = 1;
    m.aiState.moveLen = 0;
    b.move({ x: 1, y: 0 });
    b.finishTurn(m);
    expect(m.resource!.cur).toBe(2);
  });

  it('Dissipation affûtée : recharge 2, mais coûte 1 Concentration', () => {
    const b = arena({ mage: { x: 0, y: 0 } }, [{ kind: 'pyromancien', pos: { x: 4, y: 0 } }], { mage: { talents: ['dissipationAffutee'] } });
    const m = act(b, 'mage');
    m.resource!.cur = 0;
    expect(b.armReaction('dissipation')).toBe(false);
    m.resource!.cur = 2;
    expect(b.armReaction('dissipation')).toBe(true);
    b.executeAbility(b.unit('pyromancien-1')!, ABILITIES.bouleDeFeu, { x: 0, y: 0 });
    expect(m.resource!.cur).toBe(1);
    expect(m.cooldowns.dissipation).toBe(2);
  });

  it('Carapace partagée protège un allié proche', () => {
    const b = arena({ mage: { x: 0, y: 0 }, pretre: { x: 2, y: 0 } }, [{ kind: 'brute', pos: { x: 3, y: 0 } }], { mage: { talents: ['carapacePartagee'] } });
    b.unit('mage')!.armed = 'carapace';
    b.enemyAttack(b.unit('brute-1')!, ABILITIES.coup, b.unit('pretre')!, 0.1);
    expect(b.unit('mage')!.armed).toBeNull();
  });

  it('Cœur de glace : +50 % sur un boss, mais plus d’éclats', () => {
    const b = arena({ mage: { x: 0, y: 0 } }, [{ kind: 'brute', pos: { x: 4, y: 0 } }, { kind: 'brute', pos: { x: 5, y: 0 } }], { mage: { talents: ['coeurGlace'] } });
    const m = act(b, 'mage');
    m.resource!.cur = 2;
    b.addStatus(b.unit('brute-1')!, 'gele', 1);
    const ev = b.useAbility('eclat', { x: 4, y: 0 });
    expect(ev.some(e => e.t === 'damage' && e.targetId === 'brute-2')).toBe(false);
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

  it('les combats restent jouables avec tous les talents', async () => {
    const { simulate } = await import('../sim/simulate');
    for (const pick of [0, 1] as const) {
      const r = simulate('avantPoste', 3, 'heroique', pick);
      expect(['victory', 'defeat']).toContain(r.outcome);
    }
  }, 60_000);
});
