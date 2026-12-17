import { describe, expect, it } from 'vitest';
import { RAID_BOSSES } from '../data/raid';
import { STARTER, avgIlvl } from '../data/items';
import { ENCOUNTERS } from '../data/encounters';
import { Battle } from '../engine/battle';
import {
  FRIEND_ILVL_MARGIN, awardRaid, buyBot, chooseMain, dropFriend, equippedItems, friendCap, friendIds, friendKey, isRenfort,
  loadouts, publication, raidGroup, raidLoadouts, recruitFriend, resetProfile, settleCombat, toggleParty, toggleRaid, type Profile,
} from '../render/profile';

function started(main = 'guerrier', bots = ['pretre', 'voleur', 'mage']): Profile {
  const p = resetProfile();
  chooseMain(p, main);
  for (const b of bots) buyBot(p, b);
  return p;
}

/** Champion d'ami : équipement de départ de sa classe, relevé de `plus` niveaux d'objet. */
function recruit(p: Profile, userId: number, cls: string, plus = 0) {
  const items = STARTER[cls].map(it => ({ ...it, ilvl: it.ilvl + plus, power: it.power ? it.power * 2 : it.power }));
  recruitFriend(p, { userId, pseudo: `Ami${userId}`, cls, talents: [], items });
  return friendKey(userId);
}

describe('Champions d’amis', () => {
  it('copie plafonnée au niveau d’objet du champion +5, classe et pseudo conservés', () => {
    const p = started();
    const k = recruit(p, 7, 'mage', 40);
    const cap = friendCap(p);
    expect(cap).toBe(avgIlvl(equippedItems(p, 'guerrier')) + FRIEND_ILVL_MARGIN);
    const lo = loadouts(p)[k];
    expect(lo.kind).toBe('mage');
    expect(lo.name).toBe('Ami7');
    expect(lo.scale).toBeUndefined();
    expect(Math.max(...lo.items.map(i => i.ilvl))).toBe(cap);
    // la copie stockée n'est pas modifiée : elle remonte si le champion progresse
    expect(p.friendCopies[k].items[0].ilvl).toBeGreaterThan(cap);
  });

  it('2 amis au plus dans le groupe ; classes en double permises en combat', () => {
    const p = started();
    const a = recruit(p, 1, 'guerrier');
    const b = recruit(p, 2, 'pretre');
    const c = recruit(p, 3, 'mage');
    toggleParty(p, 'voleur');
    toggleParty(p, 'mage');
    toggleParty(p, a);
    toggleParty(p, b);
    expect(p.party).toEqual(['guerrier', 'pretre', a, b]);
    toggleParty(p, 'pretre');
    toggleParty(p, c);
    expect(p.party).not.toContain(c);
    expect(friendIds(p, p.party)).toEqual([1, 2]);
    toggleParty(p, 'pretre');
    const bt = Battle.create(ENCOUNTERS[Object.keys(ENCOUNTERS)[0]], 1, 'normal', loadouts(p), undefined, p.party);
    const heroes = bt.s.units.filter(u => u.team === 'hero' && !u.pet);
    expect(heroes.filter(u => u.kind === 'guerrier')).toHaveLength(2);
    expect(heroes.find(u => u.id === a)?.name).toBe('Ami1');
  });

  it('entretien comme un bot ; oublier la copie la retire des groupes', () => {
    const p = started();
    const a = recruit(p, 4, 'chasseur');
    toggleParty(p, 'mage');
    toggleParty(p, a);
    p.gold = 100;
    const g = settleCombat(p, Object.keys(ENCOUNTERS)[0], 'normal', false);
    expect(g.upkeep).toBe(15);
    dropFriend(p, 4);
    expect(p.party).not.toContain(a);
    expect(p.friendCopies[a]).toBeUndefined();
  });

  it('raid : un ami n’est pas un renfort, 2 amis au plus', () => {
    const p = started('voleur', ['guerrier', 'pretre', 'mage']);
    const [a, b, c] = [recruit(p, 1, 'druide'), recruit(p, 2, 'chaman'), recruit(p, 3, 'chasseur')];
    expect(isRenfort(p, a)).toBe(false);
    p.raidParty = ['voleur', 'guerrier', 'pretre', 'mage'];
    toggleRaid(p, a);
    toggleRaid(p, b);
    expect(raidGroup(p)).toEqual(['voleur', 'guerrier', 'pretre', 'mage', a, b]);
    toggleRaid(p, 'mage');
    toggleRaid(p, c);
    expect(raidGroup(p)).not.toContain(c);
    expect(raidLoadouts(p)[a].scale).toBeUndefined();
  });

  it('publication : champion équipé, meilleure clé, boss du raid vaincus', () => {
    const p = started();
    awardRaid(p, 0);
    awardRaid(p, 0);
    const pub = publication(p);
    expect(pub.champion?.cls).toBe('guerrier');
    expect(pub.stats.raid).toBe(1);
    expect(p.raidDefeated).toEqual([RAID_BOSSES[0].id]);
    expect(pub.stats.ilvl).toBe(avgIlvl(equippedItems(p, 'guerrier')));
  });
});
