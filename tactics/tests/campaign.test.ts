import { describe, expect, it } from 'vitest';
import { CAMPAIGN, companionRoles } from '../data/campaign';
import { defaultLoadout, makeItem } from '../data/items';
import { classAbilities, kitAt, unlockLevel } from '../data/levels';
import { Battle } from '../engine/battle';
import { playHeroTurn } from '../sim/bot';
import { buyBot, campaignNext, campaignParty, chooseMain, companionNeeded, heroicUnlocked, loadProfile, loadouts, mythicUnlocked, raidUnlocked, settleCampaign, skipCampaign } from '../render/profile';

describe('Niveaux de champion', () => {
  it('débloquent capacités, réactions (interruption d’abord), talents et légendaires', () => {
    const k1 = kitAt('guerrier', 1);
    expect(k1.abilities).toEqual(['heurt', 'defi', 'brise', 'relever']);
    expect(k1.reactions).toEqual([]);
    expect(k1.talentRanks).toBe(0);
    expect(kitAt('guerrier', 2).reactions).toEqual(['heurtInterruptif']);
    expect(kitAt('guerrier', 3).abilities).toContain('bond');
    expect(kitAt('guerrier', 4).talentRanks).toBe(1);
    expect(kitAt('guerrier', 5).reactions).toEqual(['interposition', 'heurtInterruptif']);
    expect(kitAt('guerrier', 6).abilities).toContain('rempart');
    expect(kitAt('guerrier', 7).talentRanks).toBe(2);
    expect(kitAt('guerrier', 7).legendary).toBe(false);
    expect(kitAt('guerrier', 8).legendary).toBe(true);
    expect(kitAt('guerrier', 10).talentRanks).toBe(3);
    // ordres gratuits dès le niveau 1 ; dernière capacité du Chaman au niveau 8
    expect(kitAt('paladin', 1).abilities).toContain('changerAura');
    expect(kitAt('chasseur', 1).abilities).toContain('ordreGarde');
    expect(unlockLevel('chaman', 'reflux')).toBe(8);
    expect(classAbilities('paladin')).toHaveLength(5);
    expect(kitAt('pretre', 2).reactions).toEqual(['soinUrgence']);
  });

  it('le moteur limite le kit, les talents et les effets légendaires selon le niveau', () => {
    const enc = CAMPAIGN[0].encounter;
    const leg = makeItem('guerrier', 'bijou', 115, 'legendaire', Math.random, 'corRempart');
    const lo = { guerrier: { ...defaultLoadout('guerrier'), talents: ['colereContenue', 'defiRetentissant', 'briseCrane'], items: [leg], level: 4 } };
    let b = Battle.create(enc, 1, 'normal', lo, undefined, ['guerrier']);
    let g = b.unit('guerrier')!;
    expect(g.abilities).toEqual(['heurt', 'defi', 'brise', 'bond', 'relever']);
    expect(g.reactions).toEqual(['heurtInterruptif']);
    expect(g.talents).toEqual(['colereContenue']);
    expect(g.perks).toEqual([]);
    b = Battle.create(enc, 1, 'normal', { guerrier: { ...lo.guerrier, level: 10 } }, undefined, ['guerrier']);
    g = b.unit('guerrier')!;
    expect(g.talents).toHaveLength(3);
    expect(g.perks).toEqual(['corRempart']);
  });

  it('enemyScale réduit les ennemis des combats de campagne', () => {
    const full = Battle.create({ ...CAMPAIGN[0].encounter, enemyScale: undefined }, 1, 'normal', {}, undefined, ['guerrier']);
    const camp = Battle.create(CAMPAIGN[0].encounter, 1, 'normal', {}, undefined, ['guerrier']);
    expect(camp.unit('rodeur-1')!.maxHp).toBeCloseTo(full.unit('rodeur-1')!.maxHp * CAMPAIGN[0].encounter.enemyScale!, 0);
  });
});

describe('Campagne', () => {
  it('compagnons selon le rôle du champion, groupe qui grandit, niveaux et déblocages', () => {
    expect(companionRoles('mage')).toEqual(['tank', 'healer', 'dps']);
    expect(companionRoles('paladin')).toEqual(['dps', 'healer', 'dps']);
    const p = loadProfile();
    expect(p.level).toBe(1);
    chooseMain(p, 'mage');
    expect(p.party).toEqual(['mage']);
    const f1 = campaignNext(p)!;
    expect(f1.id).toBe('c1-gue');
    expect(companionNeeded(p, f1)).toBe('tank');
    buyBot(p, 'guerrier');
    expect(companionNeeded(p, f1)).toBeNull();
    expect(campaignParty(p, f1)).toEqual(['mage', 'guerrier']);
    expect(loadouts(p).mage.level).toBe(1);
    const lost = settleCampaign(p, f1, false);
    expect(lost.first).toBe(false);
    expect(p.level).toBe(1);
    const r = settleCampaign(p, f1, true);
    expect(r.first).toBe(true);
    expect(r.levelTo).toBe(2);
    expect(r.loot).toHaveLength(1);
    expect(r.gold.gains).toBeGreaterThan(0);
    // rejouer ne rapporte plus rien
    const again = settleCampaign(p, f1, true);
    expect(again.first).toBe(false);
    expect(again.loot).toHaveLength(0);
    expect(p.level).toBe(2);
    const f2 = campaignNext(p)!;
    expect(companionNeeded(p, f2)).toBe('healer');
    expect(heroicUnlocked(p)).toBe(false);
    for (const f of CAMPAIGN.slice(1).filter(f => f.chapter === 1)) { if (companionNeeded(p, f)) buyBot(p, companionNeeded(p, f) === 'healer' ? 'pretre' : 'voleur'); settleCampaign(p, f, true); }
    expect(p.level).toBe(4);
    expect(heroicUnlocked(p)).toBe(true);
    expect(mythicUnlocked(p)).toBe(false);
    expect(p.party).toHaveLength(4);
    // chapitre 2 : plus de compagnon, niveaux 5 à 7, Mythique+ débloqué ; le raid reste fermé
    for (const f of CAMPAIGN.filter(f => f.chapter === 2)) { expect(companionNeeded(p, f)).toBeNull(); settleCampaign(p, f, true); }
    expect(p.level).toBe(7);
    expect(mythicUnlocked(p)).toBe(true);
    expect(raidUnlocked(p)).toBe(false);
    skipCampaign(p);
    expect(p.level).toBe(10);
    expect(mythicUnlocked(p)).toBe(true);
  });

  it('chaque combat de la campagne se joue jusqu’au bout au pilote automatique, au bon niveau', () => {
    const parties = [['mage', 'guerrier'], ['mage', 'guerrier', 'pretre'], ['mage', 'guerrier', 'pretre', 'voleur']];
    const levels = [1, 2, 2, 3, 3, 4, 4, 5, 5, 6];
    CAMPAIGN.forEach((f, i) => {
      const party = parties[Math.min(2, f.size - 2)];
      const lo = Object.fromEntries(party.map(k => [k, { ...defaultLoadout(k), level: levels[i] }]));
      const b = Battle.create(f.encounter, 7, 'normal', lo, undefined, party);
      b.start();
      let g = 0;
      while (b.s.outcome === 'ongoing' && g++ < 400) playHeroTurn(b);
      expect(b.s.outcome, f.id).not.toBe('ongoing');
    });
  });

  it('limite de tours : dépassée, le combat est perdu', () => {
    const f = CAMPAIGN.find(c => c.id === 'c2-rituel')!;
    const party = ['mage', 'guerrier', 'pretre', 'voleur'];
    const b = Battle.create({ ...f.encounter, turnLimit: 1 }, 3, 'normal', {}, undefined, party);
    b.start();
    let g = 0;
    while (b.s.outcome === 'ongoing' && g++ < 400) playHeroTurn(b);
    expect(b.s.outcome).toBe('defeat');
    expect(b.s.time).toBeGreaterThan(100);
  });

  it('braseros : la ligne annoncée jaillit un tour plus tard, brûle les héros dessus et annonce la suivante', () => {
    const f = CAMPAIGN.find(c => c.id === 'c2-pont')!;
    const b = Battle.create(f.encounter, 3, 'normal', {}, undefined, ['mage', 'guerrier', 'pretre', 'voleur']);
    b.start();
    const alerte = b.s.zones.find(z => z.kind === 'alerte')!;
    expect(alerte.cells.every(c => c.x === 6)).toBe(true);
    const mage = b.unit('mage')!;
    mage.pos = { ...alerte.cells[2] };
    const hp = mage.hp;
    let g = 0;
    while (b.s.time < 100 && b.s.outcome === 'ongoing' && g++ < 50) b.endTurn();
    expect(b.s.zones.some(z => z.kind === 'fire' && z.ownerId === 'brasero')).toBe(true);
    expect(b.s.zones.find(z => z.kind === 'alerte')!.cells[0].x).toBe(9);
    expect(mage.hp).toBeLessThan(hp);
  });

  it('le Geôlier s’enfuit sous 30 % de ses PV : victoire', () => {
    const f = CAMPAIGN.find(c => c.id === 'c2-geolier')!;
    const b = Battle.create(f.encounter, 3, 'normal', {}, undefined, ['mage', 'guerrier', 'pretre', 'voleur']);
    b.start();
    const boss = b.alive('enemy').find(e => e.boss)!;
    boss.hp = Math.floor(boss.maxHp * 0.31);
    b.checkOutcome();
    expect(b.s.outcome).toBe('ongoing');
    boss.hp = Math.floor(boss.maxHp * 0.29);
    b.checkOutcome();
    expect(b.s.outcome).toBe('victory');
    expect(boss.state).toBe('dead');
  });
});
