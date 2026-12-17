import { describe, expect, it } from 'vitest';
import { K } from '../data/abilities';
import { ENCOUNTERS } from '../data/encounters';
import { defaultLoadout } from '../data/items';
import { Battle } from '../engine/battle';
import type { BattleEvent, EncounterDef, HeroLoadout, Pos } from '../engine/types';
import { Meter } from '../render/meter';
import { playHeroTurn } from '../sim/bot';
import { loadoutsFor } from '../sim/simulate';

function arena(heroes: Record<string, Pos>, enemies: { kind: string; pos: Pos }[], talents: string[] = []): Battle {
  const enc: EncounterDef = { id: 'test', name: 'Test', subtitle: '', width: 8, height: 8, map: Array(8).fill('........'), heroes, enemies, summonPoints: [{ x: 0, y: 0 }] };
  const lo: Record<string, HeroLoadout> = { druide: { ...defaultLoadout('druide'), talents } };
  return Battle.create(enc, 42, 'heroique', lo);
}
const act = (b: Battle, id: string) => { const u = b.unit(id)!; b.s.currentId = u.id; u.actions = 1; u.moved = false; return u; };
const use = (b: Battle, id: string, ab: string, target: Pos) => { act(b, id); return b.useAbility(ab, target); };
const startTurn = (b: Battle, id: string) => (b as unknown as { startTurn(u: unknown): boolean }).startTurn(b.unit(id));
const finish = (b: Battle, id: string) => b.finishTurn(b.unit(id)!);
/** Un tour complet de l'unité (début puis fin). */
const turn = (b: Battle, id: string) => { startTurn(b, id); finish(b, id); };

describe('Druide du Renouveau', () => {
  it('Bourgeon : 3 soins, puis floraison (+1 Sève) qui saute sur l’allié adjacent le plus blessé', () => {
    const b = arena({ druide: { x: 1, y: 2 }, guerrier: { x: 3, y: 3 }, voleur: { x: 4, y: 4 }, mage: { x: 3, y: 4 } }, [{ kind: 'brute', pos: { x: 7, y: 7 } }]);
    const g = b.unit('guerrier')!, v = b.unit('voleur')!, m = b.unit('mage')!;
    g.hp = 100; v.hp = 100; m.hp = 150;
    use(b, 'druide', 'bourgeon', g.pos);
    finish(b, 'druide');
    expect(b.status(g, 'regen')?.turns).toBe(3);
    turn(b, 'guerrier'); turn(b, 'guerrier');
    expect(b.has(g, 'regen')).toBe(true);
    startTurn(b, 'guerrier');
    expect(g.hp).toBeGreaterThan(100);
    expect(b.has(g, 'regen')).toBe(false);
    expect(b.unit('druide')!.resource!.cur).toBe(1);
    // le voleur (diagonale, 42 %) est plus blessé que le mage (79 %)
    expect(b.has(v, 'regen')).toBe(true);
    expect(b.has(m, 'regen')).toBe(false);
    // la Régénération qui a sauté fleurit sans sauter de nouveau
    turn(b, 'voleur'); turn(b, 'voleur'); turn(b, 'voleur');
    expect(b.unit('druide')!.resource!.cur).toBe(2);
    expect(b.s.units.filter(u => b.has(u, 'regen'))).toHaveLength(0);
  });

  it('Maîtrise : la Régénération soigne davantage sous 50 % de PV', () => {
    const b = arena({ druide: { x: 1, y: 2 }, guerrier: { x: 3, y: 3 } }, [{ kind: 'brute', pos: { x: 7, y: 7 } }]);
    const g = b.unit('guerrier')!;
    use(b, 'druide', 'bourgeon', g.pos);
    g.hp = g.maxHp - 200;
    startTurn(b, 'guerrier');
    const high = g.hp - (g.maxHp - 200);
    g.hp = 50;
    startTurn(b, 'guerrier');
    expect(g.hp - 50).toBeGreaterThan(high);
  });

  it('Sève vive : ×1,5 sur une cible qui a une Régénération', () => {
    const heal = (regen: boolean) => {
      const b = arena({ druide: { x: 1, y: 2 }, guerrier: { x: 3, y: 3 } }, [{ kind: 'brute', pos: { x: 7, y: 7 } }]);
      const g = b.unit('guerrier')!;
      if (regen) b.applyRegen(b.unit('druide')!, g, 1);
      g.hp = 50;
      use(b, 'druide', 'seveVive', g.pos);
      return g.hp - 50;
    };
    expect(heal(true) / heal(false)).toBeCloseTo(K.seveViveRegen, 1);
  });

  it('Éclosion : consomme la Régénération pour son reste +20 % (Éclosion fertile : floraison)', () => {
    for (const fertile of [false, true]) {
      const b = arena({ druide: { x: 1, y: 2 }, guerrier: { x: 3, y: 3 }, voleur: { x: 3, y: 4 } }, [{ kind: 'brute', pos: { x: 7, y: 7 } }], fertile ? ['eclosionFertile'] : []);
      const d = b.unit('druide')!, g = b.unit('guerrier')!, v = b.unit('voleur')!;
      d.resource!.cur = 3;
      expect(b.validTargets(act(b, 'druide'), 'eclosion')).toHaveLength(0);
      b.applyRegen(d, g, 1);
      g.hp = 50; v.hp = 50;
      const tick = b.status(g, 'regen')!.value!;
      use(b, 'druide', 'eclosion', g.pos);
      expect(b.has(g, 'regen')).toBe(false);
      expect(g.hp - 50).toBe(Math.round(3 * tick * (1 + d.mastery / 100) * K.eclosion * (1 + d.versa / 200)));
      expect(d.resource!.cur).toBe(fertile ? 1 : 1);
      expect(b.has(v, 'regen')).toBe(fertile);
    }
  });

  it('Bosquet : Régénération sur les alliés à 2 cases ou moins, sans propagation', () => {
    const b = arena({ druide: { x: 1, y: 2 }, guerrier: { x: 3, y: 3 }, voleur: { x: 4, y: 4 }, mage: { x: 6, y: 6 } }, [{ kind: 'brute', pos: { x: 7, y: 0 } }]);
    b.unit('druide')!.resource!.cur = 4;
    use(b, 'druide', 'bosquet', { x: 3, y: 4 });
    expect(b.has(b.unit('guerrier')!, 'regen')).toBe(true);
    expect(b.has(b.unit('voleur')!, 'regen')).toBe(true);
    expect(b.has(b.unit('mage')!, 'regen')).toBe(false);
    expect(b.status(b.unit('guerrier')!, 'regen')!.seed).toBe(0);
    expect(b.unit('druide')!.cooldowns.bosquet).toBe(5);
  });

  it('Ronces : dégâts et Ralenti à l’entrée et au début du tour, 2 tours', () => {
    const b = arena({ druide: { x: 1, y: 2 } }, [{ kind: 'brute', pos: { x: 6, y: 2 } }]);
    use(b, 'druide', 'ronces', { x: 4, y: 2 });
    const e = b.unit('brute-1')!;
    const hp = e.hp;
    b.moveUnit(e, [{ x: 6, y: 2 }, { x: 5, y: 2 }, { x: 4, y: 2 }]);
    expect(e.hp).toBeLessThan(hp);
    expect(b.has(e, 'ralenti')).toBe(true);
    startTurn(b, 'brute-1');
    expect(b.has(e, 'gele')).toBe(true);
    e.nextAt = b.s.time + 200;
    startTurn(b, 'brute-1');
    expect(b.s.zones.filter(z => z.kind === 'ronces')).toHaveLength(0);
  });

  it('Ronces étouffantes : un ennemi qui y commence une incantation est interrompu', () => {
    const b = arena({ druide: { x: 1, y: 2 }, guerrier: { x: 2, y: 5 } }, [{ kind: 'pyromancien', pos: { x: 4, y: 2 } }], ['roncesEtouffantes']);
    use(b, 'druide', 'ronces', { x: 4, y: 2 });
    expect(b.unit('druide')!.cooldowns.ronces).toBe(4);
    const p = b.unit('pyromancien-1')!;
    b.s.currentId = p.id; p.actions = 1;
    b.executeAbility(p, b.ab(p, 'bouleDeFeu'), b.unit('guerrier')!.pos);
    expect(p.cast).toBeNull();
  });

  it('Peau d’écorce : −30 % sur le coup suivant (Écorce de fer : −50 %), puis recharge', () => {
    const dmg = (tal: string[], armed: boolean) => {
      const b = arena({ druide: { x: 1, y: 2 }, guerrier: { x: 3, y: 3 } }, [{ kind: 'brute', pos: { x: 4, y: 3 } }], tal);
      act(b, 'druide');
      if (armed) expect(b.armReaction('peauEcorce')).toBe(true);
      const e = b.unit('brute-1')!;
      const before = b.unit('guerrier')!.hp;
      b.enemyAttack(e, b.ab(e, 'coup'), b.unit('guerrier')!, 1);
      if (armed) expect(b.unit('druide')!.cooldowns.peauEcorce).toBe(tal.includes('ecorceFer') ? 4 : 3);
      return before - b.unit('guerrier')!.hp;
    };
    const base = dmg([], false);
    expect(dmg([], true) / base).toBeCloseTo(0.7, 1);
    expect(dmg(['ecorceFer'], true) / base).toBeCloseTo(0.5, 1);
  });

  it('Renaissance : relève aussitôt un allié qui tombe, une fois par combat', () => {
    const b = arena({ druide: { x: 1, y: 2 }, guerrier: { x: 3, y: 3 } }, [{ kind: 'brute', pos: { x: 4, y: 3 } }]);
    act(b, 'druide');
    expect(b.armReaction('renaissance')).toBe(true);
    const g = b.unit('guerrier')!;
    b.hit(b.unit('brute-1')!, g, 0, { raw: 9999 });
    expect(g.state).toBe('alive');
    expect(g.hp).toBe(Math.round(g.maxHp * K.reviveHp));
    expect(b.s.downs).toBe(0);
    act(b, 'druide');
    expect(b.armReaction('renaissance')).toBe(false);
  });

  it('Croissance rapide : 2 tours ; Semis : saute sur 2 alliés, −20 % ; Floraison concentrée : re-soin', () => {
    const run = (tal: string[]) => {
      const b = arena({ druide: { x: 1, y: 2 }, guerrier: { x: 3, y: 3 }, voleur: { x: 4, y: 3 }, mage: { x: 3, y: 4 } }, [{ kind: 'brute', pos: { x: 7, y: 7 } }], tal);
      const g = b.unit('guerrier')!;
      for (const id of ['guerrier', 'voleur', 'mage']) b.unit(id)!.hp = 100;
      use(b, 'druide', 'bourgeon', g.pos);
      const turns = b.status(g, 'regen')!.turns;
      for (let i = 0; i < turns; i++) turn(b, 'guerrier');
      return { turns, healed: g.hp - 100, jumped: ['voleur', 'mage'].filter(id => b.has(b.unit(id)!, 'regen')).length };
    };
    const base = run([]);
    expect(run(['croissanceRapide']).turns).toBe(2);
    const semis = run(['semis']);
    expect(semis.jumped).toBe(2);
    expect(base.jumped).toBe(1);
    const conc = run(['floraisonConcentree']);
    expect(conc.jumped).toBe(0);
    expect(conc.healed).toBeGreaterThan(base.healed);
  });

  it('les combats avec le Druide se terminent, et le compteur attribue tout', () => {
    const party = ['guerrier', 'druide', 'voleur', 'mage'];
    for (const id of Object.keys(ENCOUNTERS)) for (const t of [0, 1] as const) {
      const b = Battle.create(ENCOUNTERS[id], 5, 'heroique', loadoutsFor(t), undefined, party);
      const ev: BattleEvent[] = [...b.start()];
      for (let g = 0; g < 300 && b.s.outcome === 'ongoing'; g++) ev.push(...playHeroTurn(b));
      expect(b.s.outcome).not.toBe('ongoing');
      const m = new Meter();
      for (const e of ev) m.push(e, x => b.unit(x));
      for (const mode of ['degats', 'soins', 'subis'] as const) for (const r of m.rows(mode)) expect(Object.keys(r.by)).not.toContain('autre');
    }
  }, 120_000);
});

describe('Légendaires des nouvelles classes', () => {
  it('Graine d’épine : la floraison ralentit les ennemis adjacents à l’allié', () => {
    const b = arena({ druide: { x: 1, y: 2 }, guerrier: { x: 3, y: 3 } }, [{ kind: 'brute', pos: { x: 4, y: 4 } }, { kind: 'rodeur', pos: { x: 6, y: 6 } }]);
    const d = b.unit('druide')!;
    d.perks.push('graineEpine');
    b.applyRegen(d, b.unit('guerrier')!, 0);
    for (let i = 0; i < 3; i++) turn(b, 'guerrier');
    expect(b.has(b.unit('brute-1')!, 'ralenti')).toBe(true);
    expect(b.has(b.unit('rodeur-1')!, 'ralenti')).toBe(false);
  });

  it('Croc de la meute : le Fauve bondit et mord la cible de l’Assaut sauvage', () => {
    const b = Battle.create({ id: 't', name: 'T', subtitle: '', width: 8, height: 8, map: Array(8).fill('........'), heroes: { chasseur: { x: 1, y: 1 } }, enemies: [{ kind: 'brute', pos: { x: 2, y: 1 } }] }, 1, 'heroique');
    const h = b.unit('chasseur')!;
    h.perks.push('crocMeute');
    h.resource!.cur = 3;
    const pet = b.unit(h.petId)!;
    b.teleport(pet, { x: 7, y: 7 });
    b.s.currentId = h.id; h.actions = 1;
    const ev = b.useAbility('assautSauvage', { x: 2, y: 1 });
    expect(Math.abs(pet.pos.x - 2) + Math.abs(pet.pos.y - 1)).toBe(1);
    expect(ev.some(e => e.t === 'damage' && e.sourceId === pet.id)).toBe(true);
  });

  it('Conque des abysses : Reflux garde le totem et remet sa durée à zéro', () => {
    const enc = { id: 't', name: 'T', subtitle: '', width: 8, height: 8, map: Array(8).fill('........'), heroes: { chaman: { x: 1, y: 2 } }, enemies: [{ kind: 'brute', pos: { x: 7, y: 7 } }] };
    const b = Battle.create(enc, 1, 'heroique');
    const c = b.unit('chaman')!;
    c.perks.push('conqueAbysses');
    b.s.currentId = c.id; c.actions = 1;
    b.useAbility('totemSoin', { x: 2, y: 2 });
    const tm = b.totemsOf(c)[0];
    tm.aiState.life = 1;
    c.actions = 1;
    b.useAbility('reflux', tm.pos);
    expect(tm.state).toBe('alive');
    expect(tm.aiState.life).toBe(K.totemVie);
    expect(c.resource!.cur).toBe(2);
  });
});
