import { describe, expect, it } from 'vitest';
import { ABILITIES, K } from '../data/abilities';
import { ENCOUNTERS } from '../data/encounters';
import { defaultLoadout } from '../data/items';
import { Battle, heroPlacement } from '../engine/battle';
import type { EncounterDef, HeroLoadout, Pos } from '../engine/types';
import { playHeroTurn } from '../sim/bot';
import { loadoutsFor } from '../sim/simulate';

function arena(heroes: Record<string, Pos>, enemies: { kind: string; pos: Pos }[], talents: string[] = []): Battle {
  const enc: EncounterDef = { id: 'test', name: 'Test', subtitle: '', width: 10, height: 10, map: Array(10).fill('..........'), heroes, enemies, summonPoints: [{ x: 0, y: 0 }] };
  const lo: Record<string, HeroLoadout> = { paladin: { ...defaultLoadout('paladin'), talents } };
  return Battle.create(enc, 42, 'heroique', lo);
}
const act = (b: Battle, id: string) => { const u = b.unit(id)!; b.s.currentId = u.id; u.actions = 1; u.moved = false; return u; };
const use = (b: Battle, id: string, ab: string, target: Pos) => { act(b, id); return b.useAbility(ab, target); };
const startTurn = (b: Battle, id: string) => (b as unknown as { startTurn(u: unknown): boolean }).startTurn(b.unit(id));
const zele = (b: Battle) => b.unit('paladin')!.resource!.cur;

describe('Paladin Gardien', () => {
  it('Zèle : +1 par allié dans l’aura (5×5), 2 au maximum ; Communion : 3, aura 3×3 ; Zèle combatif : 1', () => {
    const heroes = { paladin: { x: 4, y: 4 }, pretre: { x: 6, y: 6 }, voleur: { x: 3, y: 4 }, mage: { x: 4, y: 2 } };
    const far = [{ kind: 'brute', pos: { x: 9, y: 9 } }];
    let b = arena(heroes, far);
    startTurn(b, 'paladin');
    expect(zele(b)).toBe(2);
    b = arena(heroes, far, ['communion']);
    expect(b.auraRange(b.unit('paladin')!)).toBe(1);
    startTurn(b, 'paladin');
    expect(zele(b)).toBe(1); // seul le voleur est à 1 case
    b = arena({ ...heroes, pretre: { x: 5, y: 5 }, mage: { x: 4, y: 3 } }, far, ['communion']);
    startTurn(b, 'paladin');
    expect(zele(b)).toBe(3);
    b = arena(heroes, far, ['zeleCombatif']);
    startTurn(b, 'paladin');
    expect(zele(b)).toBe(1);
  });

  it('Auras : rempart −10 % de dégâts subis, ardeur +10 % de dégâts et de soins ; changement gratuit, une fois par tour', () => {
    const b = arena({ paladin: { x: 4, y: 4 }, pretre: { x: 5, y: 5 }, voleur: { x: 4, y: 7 }, mage: { x: 2, y: 4 } }, [{ kind: 'brute', pos: { x: 9, y: 9 } }]);
    const p = b.unit('paladin')!, pr = b.unit('pretre')!, v = b.unit('voleur')!, m = b.unit('mage')!, e = b.unit('brute-1')!;
    const m0 = 1 + p.mastery / 100;
    expect(b.has(p, 'auraRempart')).toBe(true);
    // même armure (tissu) : le mage est dans l'aura, pas le prêtre déplacé au loin
    pr.pos = { x: 8, y: 8 };
    expect(b.computeDamage(e, m, 1000, false) / b.computeDamage(e, pr, 1000, false)).toBeCloseTo((1 - K.aura * m0) * (1 - pr.versa / 400) / (1 - pr.versa / 400) * (1 - m.versa / 400) / (1 - pr.versa / 400), 2);
    pr.pos = { x: 5, y: 5 };
    const before = b.computeDamage(m, e, 1000, false);
    use(b, 'paladin', 'changerAura', p.pos);
    expect(p.actions).toBe(1);
    expect(b.has(p, 'auraArdeur')).toBe(true);
    expect(b.canUse(p, 'changerAura').ok).toBe(false);
    expect(b.computeDamage(m, e, 1000, false) / before).toBeCloseTo(1 + K.aura * m0, 2);
    pr.hp = 100; v.hp = 100;
    b.heal(pr, pr, 100); b.heal(v, v, 100);
    expect(pr.hp - 100).toBe(Math.round(100 * (1 + pr.versa / 200) * (1 + K.aura * m0)));
    expect(v.hp - 100).toBe(Math.round(100 * (1 + v.versa / 200)));
    // tombé puis relevé : il retrouve l'aura choisie
    p.hp = 1;
    b.hit(e, p, 0, { raw: 500 });
    expect(b.has(p, 'auraArdeur')).toBe(false);
    p.state = 'alive'; p.hp = 100;
    startTurn(b, 'paladin');
    expect(b.has(p, 'auraArdeur')).toBe(true);
  });

  it('Marteau béni soigne de 30 % des dégâts ; Jugement : +50 % et +20 de Rupture sur un boss Provoqué, soin 15 %', () => {
    let b = arena({ paladin: { x: 4, y: 4 } }, [{ kind: 'brute', pos: { x: 5, y: 4 } }]);
    let p = b.unit('paladin')!;
    p.hp = 100;
    let ev = use(b, 'paladin', 'marteauBeni', { x: 5, y: 4 });
    const dmg = ev.find(e => e.t === 'damage');
    const heal = ev.find(e => e.t === 'heal');
    expect(dmg && heal && dmg.t === 'damage' && heal.t === 'heal' && heal.amount).toBe(Math.round(dmg!.t === 'damage' ? dmg!.amount * K.marteauSoin * (1 + p.versa / 200) : 0));
    b = arena({ paladin: { x: 4, y: 4 } }, [{ kind: 'gardienne', pos: { x: 5, y: 4 } }], ['jugement']);
    p = b.unit('paladin')!;
    const boss = b.unit('gardienne-1')!;
    const plain = b.preview(p, 'marteauBeni', boss.pos).find(e => e.kind === 'damage')!.amount;
    b.taunt(p, boss);
    act(b, 'paladin');
    const pv = b.preview(p, 'marteauBeni', boss.pos);
    expect(pv.find(e => e.kind === 'damage')!.amount).toBeCloseTo(plain * 1.5, -1);
    expect(pv.some(e => e.label === 'Rupture +20')).toBe(true);
  });

  it('Bouclier lancé : provoque la cible et rebondit sur un 2ᵉ ennemi à 2 cases ; Bouclier étourdissant interrompt', () => {
    const b = arena({ paladin: { x: 1, y: 1 } }, [{ kind: 'pyromancien', pos: { x: 4, y: 1 } }, { kind: 'brute', pos: { x: 5, y: 2 } }, { kind: 'rodeur', pos: { x: 8, y: 8 } }], ['bouclierEtourdissant']);
    const py = b.unit('pyromancien-1')!;
    py.cast = { abilityId: 'bouleDeFeu', turnsLeft: 1, cells: [], targetId: 'paladin' };
    const ev = use(b, 'paladin', 'bouclierLance', py.pos);
    expect(b.status(py, 'provoque')?.sourceId).toBe('paladin');
    expect(b.status(b.unit('brute-1')!, 'provoque')?.sourceId).toBe('paladin');
    expect(b.has(b.unit('rodeur-1')!, 'provoque')).toBe(false);
    expect(ev.some(e => e.t === 'interrupt')).toBe(true);
    expect(b.unit('paladin')!.cooldowns.bouclierLance).toBe(3);
  });

  it('Sol sacré : dégâts aux ennemis qui y commencent leur tour ; Sol radieux couvre l’aura et soigne les alliés', () => {
    let b = arena({ paladin: { x: 4, y: 4 }, voleur: { x: 6, y: 6 } }, [{ kind: 'brute', pos: { x: 5, y: 4 } }]);
    use(b, 'paladin', 'solSacre', { x: 4, y: 4 });
    expect(b.s.zones[0].cells).toHaveLength(9);
    const e = b.unit('brute-1')!;
    const hp = e.hp;
    startTurn(b, 'brute-1');
    expect(e.hp).toBeLessThan(hp);
    b = arena({ paladin: { x: 4, y: 4 }, voleur: { x: 6, y: 6 } }, [{ kind: 'brute', pos: { x: 9, y: 9 } }], ['solRadieux']);
    use(b, 'paladin', 'solSacre', { x: 4, y: 4 });
    expect(b.s.zones[0].cells).toHaveLength(25);
    const v = b.unit('voleur')!;
    v.hp = 100;
    startTurn(b, 'voleur');
    expect(v.hp).toBeGreaterThan(100);
  });

  it('Serment de garde : bouclier sur les alliés de l’aura (3 Zèle) ; Rayonnement : aura ×2, +1 case, −30 % pour le Paladin', () => {
    const b = arena({ paladin: { x: 4, y: 4 }, pretre: { x: 6, y: 6 }, voleur: { x: 7, y: 4 }, mage: { x: 3, y: 3 } }, [{ kind: 'brute', pos: { x: 9, y: 9 } }]);
    const p = b.unit('paladin')!, e = b.unit('brute-1')!;
    p.resource!.cur = 5;
    use(b, 'paladin', 'sermentGarde', p.pos);
    expect(['paladin', 'pretre', 'mage'].every(id => b.has(b.unit(id)!, 'protege'))).toBe(true);
    expect(b.has(b.unit('voleur')!, 'protege')).toBe(false);
    expect(p.resource!.cur).toBe(2);
    const self0 = b.computeDamage(e, p, 1000, false);
    const v = b.unit('voleur')!;
    p.resource!.cur = 5;
    use(b, 'paladin', 'rayonnement', p.pos);
    expect(b.auraRange(p)).toBe(3);
    expect(b.inAura(p, v)).toBe(true);
    const m0 = 1 + p.mastery / 100;
    expect(b.computeDamage(e, p, 1000, false) / self0).toBeCloseTo((1 - K.rayonnementReduc) * (1 - 2 * K.aura * m0) / (1 - K.aura * m0), 1);
  });

  it('Sacrifice : le Paladin encaisse 50 % d’une attaque annoncée sur un allié de l’aura ; Sacrifice absolu : 100 %', () => {
    for (const [tal, share] of [[[], 0.5], [['sacrificeAbsolu'], 1]] as const) {
      const b = arena({ paladin: { x: 4, y: 4 }, mage: { x: 5, y: 5 } }, [{ kind: 'brute', pos: { x: 6, y: 5 } }], [...tal]);
      const p = b.unit('paladin')!, m = b.unit('mage')!, e = b.unit('brute-1')!;
      act(b, 'paladin');
      expect(b.armReaction('sacrifice')).toBe(true);
      const pm = m.hp, pp = p.hp;
      b.enemyAttack(e, ABILITIES.coupLourd, m, K.coupLourd);
      expect(pp - p.hp).toBeGreaterThan(0);
      if (share === 1) expect(m.hp).toBe(pm);
      else expect(pm - m.hp).toBeGreaterThan(0);
      expect(p.cooldowns.sacrifice).toBe(share === 1 ? 5 : 3);
      expect(p.armed).toBe(null);
    }
  });

  it('Étendard de l’aube : l’ancienne aura reste active jusqu’au début du prochain tour du Paladin', () => {
    const b = arena({ paladin: { x: 4, y: 4 }, pretre: { x: 5, y: 5 }, voleur: { x: 4, y: 7 }, mage: { x: 2, y: 4 } }, [{ kind: 'brute', pos: { x: 9, y: 9 } }]);
    const p = b.unit('paladin')!, pr = b.unit('pretre')!;
    p.perks.push('etendardAube');
    use(b, 'paladin', 'changerAura', p.pos);
    expect(b.has(p, 'auraArdeur') && b.has(p, 'auraRempart')).toBe(true);
    expect(b.auraOn(pr, 'auraRempart')).toBeGreaterThan(0);
    expect(b.auraOn(pr, 'auraArdeur')).toBeGreaterThan(0);
    startTurn(b, 'paladin');
    expect(b.has(p, 'auraArdeur')).toBe(true);
    expect(b.has(p, 'auraRempart')).toBe(false);
    p.cooldowns.changerAura = 0;
    use(b, 'paladin', 'changerAura', p.pos);
    startTurn(b, 'paladin');
    expect(b.has(p, 'auraRempart')).toBe(true);
    expect(b.has(p, 'auraArdeur')).toBe(false);
  });

  it('Coup de pommeau interrompt au contact', () => {
    const b = arena({ paladin: { x: 4, y: 4 } }, [{ kind: 'pyromancien', pos: { x: 5, y: 4 } }]);
    act(b, 'paladin');
    b.armReaction('coupPommeau');
    const py = b.unit('pyromancien-1')!;
    b.s.currentId = py.id;
    py.actions = 1;
    (b as unknown as { executeAbility(u: unknown, d: unknown, t: Pos): void }).executeAbility(py, ABILITIES.bouleDeFeu, { x: 4, y: 4 });
    expect(py.cast).toBe(null);
  });

  it('Deux tanks : le Paladin se place à côté de la case du Guerrier', () => {
    const enc = ENCOUNTERS.avantPoste;
    const pl = Object.fromEntries(heroPlacement(enc, ['guerrier', 'paladin', 'pretre', 'mage']));
    const g = enc.heroes.guerrier;
    expect(pl.guerrier).toEqual(g);
    expect(Math.max(Math.abs(pl.paladin.x - g.x), Math.abs(pl.paladin.y - g.y))).toBe(1);
    // seul tank : il prend la case du Guerrier
    expect(Object.fromEntries(heroPlacement(enc, ['paladin', 'pretre', 'voleur', 'mage'])).paladin).toEqual(g);
  });

  it('pilote automatique : un combat complet avec deux tanks se termine', () => {
    const b = Battle.create(ENCOUNTERS.avantPoste, 3, 'normal', loadoutsFor(0), undefined, ['guerrier', 'paladin', 'pretre', 'mage']);
    b.start();
    for (let i = 0; i < 300 && b.s.outcome === 'ongoing'; i++) playHeroTurn(b);
    expect(b.s.outcome).not.toBe('ongoing');
  });
});
