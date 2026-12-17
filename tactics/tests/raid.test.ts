import { describe, expect, it } from 'vitest';
import { ABILITIES, K } from '../data/abilities';
import { BOT_UPKEEP } from '../data/economy';
import { defaultLoadout } from '../data/items';
import { RAID_BOSSES, RAID_REVIVES, RAID_REWARDS, RENFORT_SCALE } from '../data/raid';
import { planIntent } from '../engine/ai';
import { Battle } from '../engine/battle';
import type { EncounterDef, Pos } from '../engine/types';
import { awardRaid, buyBot, chooseMain, raidGroup, raidLoadouts, resetProfile, settleRaidBoss, toggleRaid, type Profile } from '../render/profile';
import { playHeroTurn } from '../sim/bot';

function arena(heroes: Record<string, Pos>, boss: string, bossPos: Pos = { x: 7, y: 1 }): Battle {
  const enc: EncounterDef = {
    id: 'test', name: 'Test', subtitle: '', width: 14, height: 12, map: Array(12).fill('..............'), heroes,
    enemies: [{ kind: boss, pos: bossPos }], summonPoints: [{ x: 0, y: 6 }, { x: 13, y: 6 }], boss: true,
  };
  return Battle.create(enc, 7, 'normal', {});
}
const startTurn = (b: Battle, id: string) => (b as unknown as { startTurn(u: unknown): boolean }).startTurn(b.unit(id));
const finish = (b: Battle, id: string) => b.finishTurn(b.unit(id)!);
const cast = (b: Battle, bossId: string, ab: string, target: Pos) => {
  const u = b.unit(bossId)!;
  u.actions = 1;
  b.executeAbility(u, ABILITIES[ab], target);
};

describe('Raid : Cœur du Brasier', () => {
  it('3 boss sur une arène 14×12, Rage au 25ᵉ tour', () => {
    expect(RAID_BOSSES.map(e => e.id)).toEqual(['geolier', 'forgeronne', 'avatar']);
    for (const e of RAID_BOSSES) {
      expect([e.width, e.height]).toEqual([14, 12]);
      expect(e.map).toHaveLength(12);
      for (const row of e.map) expect(row).toHaveLength(14);
      expect(Object.keys(e.heroes).length).toBeGreaterThanOrEqual(6);
    }
    const b = arena({ guerrier: { x: 7, y: 10 } }, 'geolier');
    const g = b.unit('geolier-1')!;
    g.turnCount = 23;
    startTurn(b, 'geolier-1');
    expect(b.has(g, 'enrage')).toBe(false);
    startTurn(b, 'geolier-1');
    expect(b.has(g, 'enrage')).toBe(true);
  });

  it('Chaîne brûlante : les dégâts sont répartis entre les héros à 1 case de la cible', () => {
    const dmg = (stack: boolean) => {
      const heroes: Record<string, Pos> = stack
        ? { mage: { x: 5, y: 9 }, pretre: { x: 6, y: 9 }, voleur: { x: 5, y: 10 } }
        : { mage: { x: 5, y: 9 }, pretre: { x: 9, y: 9 }, voleur: { x: 1, y: 10 } };
      const b = arena(heroes, 'geolier');
      const m = b.unit('mage')!;
      m.maxHp = m.hp = 5000;
      cast(b, 'geolier-1', 'chaineBrulante', m.pos);
      expect(b.has(m, 'chaine')).toBe(true);
      startTurn(b, 'geolier-1');
      expect(b.has(m, 'chaine')).toBe(false);
      return 5000 - m.hp;
    };
    const alone = dmg(false), shared = dmg(true);
    expect(alone).toBeGreaterThan(0);
    expect(shared).toBeLessThan(alone * 0.45);
  });

  it('Marque d’isolement : à la fin du tour du marqué, brûle les alliés à 2 cases ou moins', () => {
    const b = arena({ guerrier: { x: 5, y: 9 }, pretre: { x: 6, y: 10 }, mage: { x: 9, y: 9 } }, 'geolier');
    const g = b.unit('guerrier')!, p = b.unit('pretre')!, m = b.unit('mage')!;
    cast(b, 'geolier-1', 'marqueIsolement', g.pos);
    expect(b.has(g, 'isolement')).toBe(true);
    const [hp0, mp0, gp0] = [p.hp, m.hp, g.hp];
    finish(b, 'guerrier');
    expect(p.hp).toBeLessThan(hp0);
    expect(m.hp).toBe(mp0);
    expect(g.hp).toBe(gp0);
    expect(b.has(g, 'isolement')).toBe(false);
  });

  it('Forgeronne : un Soufflet tous les 4 tours au loin, Attisée tant qu’il vit, disparaît avec elle', () => {
    const b = arena({ guerrier: { x: 2, y: 2 } }, 'forgeronne', { x: 3, y: 2 });
    const f = b.unit('forgeronne-1')!;
    f.turnCount = 3;
    startTurn(b, 'forgeronne-1');
    const sf = b.s.units.find(u => u.kind === 'soufflet')!;
    expect(sf).toBeDefined();
    expect(sf.pos).toEqual({ x: 13, y: 6 });
    expect(b.status(f, 'attise')?.stacks).toBe(1);
    startTurn(b, 'forgeronne-1');
    expect(b.status(f, 'attise')?.stacks).toBe(2);
    const base = b.computeDamage(null, b.unit('guerrier')!, 100, false);
    expect(b.computeDamage(f, b.unit('guerrier')!, 100, false)).toBeGreaterThan(base * (1 + 2 * K.attise) * 0.99);
    b.hit(null, sf, 0, { raw: 99999 });
    startTurn(b, 'forgeronne-1');
    expect(b.has(f, 'attise')).toBe(false);
    // nouveau Soufflet, puis la Forgeronne tombe : victoire sans avoir à le tuer
    f.turnCount = 7;
    startTurn(b, 'forgeronne-1');
    expect(b.alive('enemy').some(u => u.kind === 'soufflet')).toBe(true);
    b.hit(null, f, 0, { raw: 999999 });
    expect(b.s.outcome).toBe('victory');
  });

  it('Avatar : Effondrement forcé sous 60 % et 30 %, annulé seulement par une Rupture complète', () => {
    const b = arena({ guerrier: { x: 7, y: 2 }, voleur: { x: 6, y: 1 } }, 'avatar');
    const a = b.unit('avatar-1')!;
    a.hp = Math.floor(a.maxHp * 0.6) + 5;
    b.hit(null, a, 0, { raw: 40 });
    expect(a.intent?.abilityId).toBe('effondrement');
    a.actions = 1;
    b.executeAbility(a, ABILITIES.effondrement, a.pos);
    expect(a.cast?.abilityId).toBe('effondrement');
    b.interrupt(b.unit('guerrier')!, a);
    expect(a.cast).not.toBeNull();
    b.addRupture(b.unit('voleur')!, a, a.rupture!.max);
    expect(a.cast).toBeNull();
    planIntent(b, a);
    expect(a.intent?.abilityId).not.toBe('effondrement');
    a.hp = Math.floor(a.maxHp * 0.3) + 5;
    b.hit(null, a, 0, { raw: 40 });
    expect(a.intent?.abilityId).toBe('effondrement');
  });

  it('3 relèvements par boss, Renaissance comprise', () => {
    for (const e of RAID_BOSSES) expect(e.revives).toBe(RAID_REVIVES);
    const b = Battle.create(RAID_BOSSES[0], 1, 'normal', {}, undefined, ['guerrier', 'pretre', 'druide', 'voleur', 'mage', 'chasseur']);
    expect(b.s.revivesLeft).toBe(3);
    const d = b.unit('druide')!;
    b.s.currentId = d.id;
    expect(b.armReaction('renaissance')).toBe(true);
    const v = b.unit('voleur')!;
    v.pos = { x: d.pos.x + 1, y: d.pos.y };
    b.hit(null, v, 0, { raw: 99999 });
    expect(v.state).toBe('alive');
    expect(b.s.revivesLeft).toBe(2);
    b.s.revivesLeft = 0;
    d.aiState.renaissance = 0;
    expect(b.armReaction('renaissance')).toBe(false);
    expect(Battle.create(RAID_BOSSES[0], 1, 'normal', {}).s.revivesLeft).toBe(3);
  });

  it('relèvements épuisés : plus de Relever', () => {
    const b = arena({ guerrier: { x: 7, y: 9 }, pretre: { x: 7, y: 10 } }, 'geolier');
    const g = b.unit('guerrier')!;
    b.hit(null, g, 0, { raw: 99999 });
    const p = b.unit('pretre')!;
    b.s.currentId = p.id;
    expect(b.validTargets(p, 'relever')).toHaveLength(1);
    expect(b.s.revivesLeft).toBeUndefined();
    b.s.revivesLeft = 0;
    expect(b.validTargets(p, 'relever')).toHaveLength(0);
  });

  it('les 3 boss se jouent jusqu’au bout au pilote automatique', () => {
    for (const enc of RAID_BOSSES) {
      const party = ['guerrier', 'pretre', 'druide', 'voleur', 'mage', 'chasseur'];
      const lo = Object.fromEntries(party.map(k => [k, defaultLoadout(k)]));
      const b = Battle.create(enc, 3, 'normal', lo, undefined, party);
      expect(b.heroes()).toHaveLength(6);
      b.start();
      for (let g = 0; g < 800 && b.s.outcome === 'ongoing'; g++) playHeroTurn(b);
      expect(b.s.outcome).not.toBe('ongoing');
    }
  }, 60_000);
});

describe('Raid : groupe de 6 et récompenses', () => {
  const started = (bots: string[]): Profile => {
    const p = resetProfile();
    chooseMain(p, 'voleur');
    p.gold = 5000;
    for (const k of bots) expect(buyBot(p, k)).toBe(true);
    p.gold = 0;
    return p;
  };

  it('3 bots : groupe proposé avec 2 renforts à −20 %, limite de renforts', () => {
    const p = started(['guerrier', 'pretre', 'mage']);
    const g = raidGroup(p);
    expect(g).toHaveLength(6);
    expect(g.slice(0, 4)).toEqual(['voleur', 'guerrier', 'pretre', 'mage']);
    const lo = raidLoadouts(p);
    expect(lo.guerrier.scale).toBe(0.9);
    expect(lo[g[5]].scale).toBe(RENFORT_SCALE);
    expect(lo.voleur.scale).toBeUndefined();
    // retirer un renfort puis en prendre un autre ; pas de 3ᵉ renfort
    toggleRaid(p, g[5]);
    expect(raidGroup(p)).toHaveLength(5);
    const other = ['chasseur', 'chaman', 'druide'].find(k => !raidGroup(p).includes(k) && k !== g[5])!;
    toggleRaid(p, other);
    expect(raidGroup(p)).toContain(other);
    toggleRaid(p, 'guerrier');
    toggleRaid(p, g[5]);
    expect(raidGroup(p)).not.toContain(g[5]);
    toggleRaid(p, 'voleur');
    expect(raidGroup(p)).toContain('voleur');
  });

  it('5 bots : plus de renforts', () => {
    const p = started(['guerrier', 'pretre', 'mage', 'druide', 'chaman']);
    const g = raidGroup(p);
    expect(g[0]).toBe('voleur');
    expect([...g].sort()).toEqual(['chaman', 'druide', 'guerrier', 'mage', 'pretre', 'voleur']);
    toggleRaid(p, 'chaman');
    toggleRaid(p, 'chasseur');
    expect(raidGroup(p)).not.toContain('chasseur');
  });

  it('Or et entretien par boss (renforts gratuits), butin de la classe du champion', () => {
    const p = started(['guerrier', 'pretre', 'mage']);
    p.gold = 100;
    const lost = settleRaidBoss(p, 0, false);
    expect(lost).toEqual({ gains: 0, upkeep: 3 * BOT_UPKEEP.raidBoss, gold: 85 });
    const won = settleRaidBoss(p, 2, true);
    expect(won.gains).toBe(RAID_REWARDS[2].gold);
    const l1 = awardRaid(p, 0);
    expect(l1).toHaveLength(1);
    expect(l1[0].ilvl).toBe(118);
    const l3 = awardRaid(p, 2);
    expect(l3).toHaveLength(2);
    expect(l3.every(i => i.ilvl === 121 && i.cls === 'voleur')).toBe(true);
  });
});
