import { describe, expect, it } from 'vitest';
import { BOT_PRICE, BOT_UPKEEP, GOLD_WIN, SELL_PRICE, keyGold } from '../data/economy';
import { STARTER, makeItem } from '../data/items';
import { Battle } from '../engine/battle';
import { ENCOUNTERS } from '../data/encounters';
import {
  abandonKey, award, buyBot, chooseMain, completeKey, equip, equippedItems, loadouts, resetProfile, sell, settleCombat, toggleParty, type Profile,
} from '../render/profile';

/** Profil neuf avec un champion et ses 3 bots offerts. */
function started(main = 'guerrier', bots = ['pretre', 'voleur', 'mage']): Profile {
  const p = resetProfile();
  chooseMain(p, main);
  for (const b of bots) buyBot(p, b);
  return p;
}

describe('Champion principal et bots', () => {
  it('profil neuf : un champion, 3 bots offerts, groupe complet, 0 Or', () => {
    const p = started();
    expect(p.main).toBe('guerrier');
    expect(p.bots).toEqual(['pretre', 'voleur', 'mage']);
    expect(p.party).toEqual(['guerrier', 'pretre', 'voleur', 'mage']);
    expect(p.freeBots).toBe(0);
    expect(p.gold).toBe(0);
    expect(equippedItems(p, 'guerrier').map(i => i.uid).sort()).toEqual(STARTER.guerrier.map(i => i.uid).sort());
    expect(buyBot(p, 'druide')).toBe(false);
  });

  it('achat d’un bot à 300 Or ; le champion reste toujours dans le groupe', () => {
    const p = started();
    p.gold = BOT_PRICE + 20;
    expect(buyBot(p, 'druide')).toBe(true);
    expect(p.gold).toBe(20);
    expect(p.party).toHaveLength(4);
    toggleParty(p, 'guerrier');
    expect(p.party).toContain('guerrier');
    toggleParty(p, 'mage');
    toggleParty(p, 'druide');
    expect(p.party).toEqual(['guerrier', 'pretre', 'voleur', 'druide']);
    toggleParty(p, 'chaman');
    expect(p.party).not.toContain('chaman');
  });

  it('bots : statistiques à 90 % d’un champion de même équipement', () => {
    const p = started('guerrier', ['pretre', 'voleur', 'mage']);
    const lo = loadouts(p);
    const b = Battle.create(ENCOUNTERS.avantPoste, 1, 'normal', lo, undefined, p.party);
    const ref = Battle.create(ENCOUNTERS.avantPoste, 1, 'normal', {}, undefined, p.party);
    for (const k of ['pretre', 'voleur', 'mage']) {
      expect(b.unit(k)!.maxHp / ref.unit(k)!.maxHp).toBeCloseTo(0.9, 2);
      expect(b.unit(k)!.power / ref.unit(k)!.power).toBeCloseTo(0.9, 1);
    }
    expect(b.unit('guerrier')!.maxHp).toBe(ref.unit('guerrier')!.maxHp);
  });

  it('les bots suivent le niveau d’objet du champion', () => {
    const p = started();
    const before = Battle.create(ENCOUNTERS.avantPoste, 1, 'normal', loadouts(p), undefined, p.party).unit('mage')!.power;
    const it = makeItem('guerrier', 'arme', 130, 'rare', () => 0.5);
    p.items.push(it);
    equip(p, it.uid);
    const after = Battle.create(ENCOUNTERS.avantPoste, 1, 'normal', loadouts(p), undefined, p.party).unit('mage')!.power;
    expect(after).toBeGreaterThan(before);
  });

  it('Or : victoire moins entretien, jamais sous 0 ; défaite : entretien seul', () => {
    const p = started();
    expect(settleCombat(p, 'gardienne', 'heroique', true)).toEqual({ gains: GOLD_WIN.gardienne.heroique, upkeep: 3 * BOT_UPKEEP.combat, gold: 105 });
    expect(settleCombat(p, 'forge', 'normal', false).gold).toBe(90);
    p.gold = 4;
    expect(settleCombat(p, 'forge', 'normal', false).gold).toBe(0);
  });

  it('Mythique+ : 20 Or × niveau (+50 % dans les temps), entretien par clé, aussi en cas d’abandon', () => {
    const p = started();
    p.key.level = 4;
    const r = completeKey(p, 30, 42);
    expect(r.gold.gains).toBe(keyGold(4, true));
    expect(r.gold.gains).toBe(120);
    expect(r.gold.upkeep).toBe(3 * BOT_UPKEEP.key);
    expect(abandonKey(p).upkeep).toBe(3 * BOT_UPKEEP.key);
  });

  it('butin réservé au champion ; revente contre de l’Or', () => {
    const p = started('druide', ['guerrier', 'voleur', 'mage']);
    for (let i = 0; i < 10; i++) award(p, 'gardienne', 'heroique');
    const loot = p.items.filter(i => !i.uid.startsWith('start-'));
    expect(loot.length).toBeGreaterThan(0);
    expect(loot.every(i => i.cls === 'druide')).toBe(true);
    const it = loot[0];
    p.gold = 0;
    sell(p, it.uid);
    expect(p.gold).toBe(SELL_PRICE[it.rarity]);
    expect(p.items).not.toContain(it);
  });

  it('changer de champion : équipement de départ, Or et bots gardés ; échange avec un bot', () => {
    const p = started('guerrier', ['pretre', 'voleur', 'mage']);
    const it = makeItem('guerrier', 'arme', 130, 'rare', () => 0.5);
    p.items.push(it);
    equip(p, it.uid);
    p.gold = 77;
    chooseMain(p, 'mage');
    expect(p.main).toBe('mage');
    expect(p.gold).toBe(77);
    expect(p.bots.sort()).toEqual(['guerrier', 'pretre', 'voleur']);
    expect(p.items.some(i => i.cls === 'guerrier')).toBe(false);
    expect(equippedItems(p, 'mage').every(i => i.uid.startsWith('start-'))).toBe(true);
    expect(p.party[0]).toBe('mage');
    expect(p.party).toHaveLength(4);
  });

  it('ancienne sauvegarde : le champion garde son équipement, le reste du groupe devient des bots offerts', () => {
    const p = resetProfile();
    // état d'une sauvegarde d'avant le champion principal
    for (const k of ['guerrier', 'pretre', 'voleur', 'mage']) {
      p.items.push(...STARTER[k]);
      p.equipped[k] = Object.fromEntries(STARTER[k].map(i => [i.slot, i.uid])) as Profile['equipped'][string];
    }
    const it = makeItem('voleur', 'arme', 120, 'epique', () => 0.3);
    p.items.push(it);
    p.equipped.voleur.arme = it.uid;
    p.party = ['guerrier', 'pretre', 'voleur', 'mage'];
    chooseMain(p, 'voleur');
    expect(equippedItems(p, 'voleur')).toContain(it);
    expect(p.bots).toEqual(['guerrier', 'pretre', 'mage']);
    expect(p.freeBots).toBe(0);
    expect(p.party).toEqual(['voleur', 'guerrier', 'pretre', 'mage']);
  });
});
