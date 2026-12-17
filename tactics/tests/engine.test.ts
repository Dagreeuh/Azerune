import { describe, expect, it } from 'vitest';
import { ABILITIES } from '../data/abilities';
import { Battle } from '../engine/battle';
import type { EncounterDef, Pos } from '../engine/types';
import { simulate } from '../sim/simulate';
import { ENCOUNTERS } from '../data/encounters';

/** Petite arène vide 8×8 avec les unités demandées. */
function arena(heroes: Record<string, Pos>, enemies: { kind: string; pos: Pos }[]): Battle {
  const enc: EncounterDef = {
    id: 'test', name: 'Test', subtitle: '', width: 8, height: 8,
    map: Array(8).fill('........'), heroes, enemies, summonPoints: [{ x: 0, y: 0 }],
  };
  return Battle.create(enc, 42);
}

function act(b: Battle, unitId: string) {
  const u = b.unit(unitId)!;
  b.s.currentId = u.id;
  u.actions = 1;
  return u;
}

describe('états et combos', () => {
  it('Ralenti puis Ralenti donne Gelé, et Éclat consomme Gelé avec un critique', () => {
    const b = arena({ mage: { x: 0, y: 0 } }, [{ kind: 'brute', pos: { x: 3, y: 0 } }]);
    const mage = b.unit('mage')!;
    const brute = b.unit('brute-1')!;
    b.applyChill(mage, brute);
    expect(b.has(brute, 'ralenti')).toBe(true);
    b.applyChill(mage, brute);
    expect(b.has(brute, 'gele')).toBe(true);
    expect(b.has(brute, 'ralenti')).toBe(false);
    act(b, 'mage');
    mage.resource!.cur = 3;
    const ev = b.useAbility('eclat', brute.pos);
    const dmg = ev.find(e => e.t === 'damage' && e.targetId === brute.id);
    expect(dmg && dmg.t === 'damage' && dmg.crit).toBe(true);
    expect(b.has(brute, 'gele')).toBe(false);
    expect(ev.some(e => e.t === 'combo' && e.label === 'Éclat !')).toBe(true);
  });

  it('Exposé garantit un critique et disparaît', () => {
    const b = arena({ guerrier: { x: 1, y: 1 } }, [{ kind: 'brute', pos: { x: 2, y: 1 } }]);
    const w = b.unit('guerrier')!;
    const brute = b.unit('brute-1')!;
    b.addStatus(brute, 'expose', 2);
    b.hit(w, brute, 1, { melee: false });
    expect(b.has(brute, 'expose')).toBe(false);
    expect(b.s.momentum).toBeGreaterThan(0);
  });

  it('Le flanc donne un critique et 2 points de combo au Voleur', () => {
    const b = arena({ guerrier: { x: 1, y: 3 }, voleur: { x: 3, y: 3 } }, [{ kind: 'brute', pos: { x: 2, y: 3 } }]);
    act(b, 'voleur');
    const ev = b.useAbility('frappe', { x: 2, y: 3 });
    const dmg = ev.find(e => e.t === 'damage');
    expect(dmg && dmg.t === 'damage' && dmg.crit).toBe(true);
    expect(b.unit('voleur')!.resource!.cur).toBe(2);
  });

  it('Glissement place le Voleur à l’opposé d’un allié', () => {
    const b = arena({ guerrier: { x: 2, y: 3 }, voleur: { x: 5, y: 5 } }, [{ kind: 'brute', pos: { x: 3, y: 3 } }]);
    act(b, 'voleur');
    b.useAbility('glissement', { x: 3, y: 3 });
    expect(b.unit('voleur')!.pos).toEqual({ x: 4, y: 3 });
  });
});

describe('réactions et contrôle', () => {
  it('Une réaction d’interruption armée annule l’incantation et repousse le lanceur', () => {
    const b = arena({ voleur: { x: 2, y: 2 } }, [{ kind: 'pyromancien', pos: { x: 3, y: 2 } }]);
    const r = b.unit('voleur')!;
    r.armed = 'coupSec';
    const pyro = b.unit('pyromancien-1')!;
    const before = pyro.nextAt;
    b.executeAbility(pyro, ABILITIES.bouleDeFeu, r.pos);
    expect(pyro.cast).toBeNull();
    expect(pyro.nextAt).toBe(before + 40);
    expect(r.armed).toBeNull();
  });

  it('Sur le boss, l’interruption remplit la Rupture ; pleine, elle annule l’incantation et rend Vulnérable', () => {
    const b = arena({ guerrier: { x: 3, y: 2 } }, [{ kind: 'gardienne', pos: { x: 3, y: 3 } }]);
    const boss = b.unit('gardienne-1')!;
    const w = b.unit('guerrier')!;
    boss.rupture!.cur = 70;
    w.armed = 'heurtInterruptif';
    b.executeAbility(boss, ABILITIES.eruption, boss.pos);
    expect(boss.cast).toBeNull();
    expect(boss.rupture!.cur).toBe(0);
    expect(b.has(boss, 'vulnerable')).toBe(true);
  });

  it('Zone de contrôle : un ennemi au contact du tank qui frappe ailleurs est sanctionné', () => {
    const b = arena({ guerrier: { x: 2, y: 2 }, pretre: { x: 3, y: 3 } }, [{ kind: 'brute', pos: { x: 3, y: 2 } }]);
    const brute = b.unit('brute-1')!;
    const ev: string[] = [];
    const hp = brute.hp;
    b.enemyAttack(brute, ABILITIES.coup, b.unit('pretre')!, 1);
    void ev;
    expect(brute.hp).toBeLessThan(hp);
  });

  it('Interposition redirige le coup vers le Guerrier', () => {
    const b = arena({ guerrier: { x: 2, y: 2 }, pretre: { x: 2, y: 3 } }, [{ kind: 'rodeur', pos: { x: 3, y: 3 } }]);
    b.unit('guerrier')!.armed = 'interposition';
    const p = b.unit('pretre')!;
    b.enemyAttack(b.unit('rodeur-1')!, ABILITIES.dague, p, 1.1);
    expect(p.hp).toBe(p.maxHp);
    expect(b.unit('guerrier')!.hp).toBeLessThan(b.unit('guerrier')!.maxHp);
  });

  it('Un héros à 0 PV est à terre, puis relevé par un allié adjacent', () => {
    const b = arena({ guerrier: { x: 2, y: 2 }, pretre: { x: 2, y: 3 } }, [{ kind: 'brute', pos: { x: 6, y: 6 } }]);
    const w = b.unit('guerrier')!;
    w.hp = 1;
    b.hit(b.unit('brute-1')!, w, 1, { noCrit: true });
    expect(w.state).toBe('downed');
    act(b, 'pretre');
    b.useAbility('relever', w.pos);
    expect(w.state).toBe('alive');
    expect(w.hp).toBe(Math.round(w.maxHp * 0.3));
  });
});

describe('frise et déterminisme', () => {
  it('Une action rapide fait rejouer plus tôt qu’une action lourde', () => {
    const mk = () => arena({ guerrier: { x: 2, y: 2 } }, [{ kind: 'brute', pos: { x: 3, y: 2 } }]);
    const a = mk(); a.start();
    const b2 = mk(); b2.start();
    const wa = a.unit('guerrier')!, wb = b2.unit('guerrier')!;
    const t0 = wa.nextAt;
    wa.resource!.cur = 5; wb.resource!.cur = 5;
    a.useAbility('defi', { x: 3, y: 2 }); a.endTurn();
    b2.useAbility('rempart', wb.pos); b2.endTurn();
    expect(wa.nextAt - t0).toBeLessThan(wb.nextAt - t0);
  });

  it('Même graine, même combat', () => {
    expect(simulate('avantPoste', 7)).toEqual(simulate('avantPoste', 7));
  });

  it('Les deux rencontres se terminent avec le pilote automatique', () => {
    for (const id of ['avantPoste', 'gardienne']) {
      for (const seed of [1, 2, 3]) expect(simulate(id, seed).outcome).not.toBe('ongoing');
    }
  }, 60_000);
});

describe('Mana et difficulté', () => {
  it('Le Prêtre récupère 1 Mana pour 8 dégâts absorbés par ses boucliers', () => {
    const b = arena({ pretre: { x: 1, y: 1 }, guerrier: { x: 2, y: 1 } }, [{ kind: 'brute', pos: { x: 6, y: 6 } }]);
    const p = b.unit('pretre')!;
    const w = b.unit('guerrier')!;
    p.resource!.cur = 50;
    b.shield(p, w, 100);
    b.hit(null, w, 0, { raw: 200, noCrit: true });
    expect(p.resource!.cur).toBe(50 + Math.floor(100 / 8));
  });

  it('En Normal, les ennemis ont 20 % de PV et de puissance en moins', () => {
    const n = Battle.create(ENCOUNTERS.avantPoste, 1, 'normal').unit('brute-1')!;
    const h = Battle.create(ENCOUNTERS.avantPoste, 1, 'heroique').unit('brute-1')!;
    expect(n.maxHp / h.maxHp).toBeCloseTo(0.8, 1);
    expect(n.power / h.power).toBeCloseTo(0.8, 1);
    expect(Battle.create(ENCOUNTERS.avantPoste, 1, 'normal').unit('guerrier')!.maxHp).toBe(Battle.create(ENCOUNTERS.avantPoste, 1, 'heroique').unit('guerrier')!.maxHp);
  });
});
