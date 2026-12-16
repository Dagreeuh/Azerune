import { describe, expect, it } from 'vitest';
import { DUNGEON, MIN_KEY, keyDelta, keyScale, rollAffixes, roomTurns } from '../data/dungeon';
import { ENCOUNTERS } from '../data/encounters';
import { rollMythicLoot } from '../data/items';
import { Battle } from '../engine/battle';
import type { EncounterDef } from '../engine/types';
import { simulateDungeon } from '../sim/dungeon';
import { loadoutsFor } from '../sim/simulate';

const ctx = { classes: ['guerrier', 'pretre', 'voleur', 'mage'], ownedLegendaries: [], firstHeroicBoss: false };
const seq = (vals: number[]) => { let i = 0; return () => vals[i++ % vals.length]; };

describe('Mythique+', () => {
  it('affixes : Garnison et Tyran alternent, +1 affixe à +4, +2 à +7, sans doublon', () => {
    expect(rollAffixes(2, 0)).toEqual(['garnison']);
    expect(rollAffixes(3, 1)).toEqual(['tyran']);
    expect(rollAffixes(4, 0, seq([0]))).toEqual(['garnison', 'exaltation']);
    const a = rollAffixes(7, 1, seq([0.9, 0.9]));
    expect(a).toHaveLength(3);
    expect(new Set(a).size).toBe(3);
  });

  it('évolution de la clé selon le temps', () => {
    const L = DUNGEON.limit;
    expect(keyDelta(L * 0.8, L)).toBe(2);
    expect(keyDelta(L * 0.8 + 0.1, L)).toBe(1);
    expect(keyDelta(L, L)).toBe(1);
    expect(keyDelta(L + 0.1, L)).toBe(-1);
  });

  it('temps d’une salle : frise + 3 tours par héros à terre', () => {
    expect(roomTurns({ time: 1250, downs: 2 })).toBe(12.5 + 2 * DUNGEON.deathPenalty);
  });

  it('niveau de clé et affixes renforcent les bons ennemis', () => {
    const enc: EncounterDef = { ...ENCOUNTERS.gardienne };
    const stat = (kind: string, level: number, affixes: string[]) =>
      Battle.create(enc, 1, 'heroique', {}, { level, affixes }).s.units.find(u => u.kind === kind)!.maxHp;
    const base = { brute: stat('brute', MIN_KEY, []), gardienne: stat('gardienne', MIN_KEY, []) };
    // une clé ignore la difficulté demandée : base Normal
    expect(base.brute).toBe(Battle.create(enc, 1, 'normal').s.units.find(u => u.kind === 'brute')!.maxHp);
    expect(stat('brute', 5, []) / base.brute).toBeCloseTo(keyScale(5), 2);
    expect(stat('brute', MIN_KEY, ['garnison']) / base.brute).toBeCloseTo(1.2, 2);
    expect(stat('gardienne', MIN_KEY, ['garnison'])).toBe(base.gardienne);
    expect(stat('gardienne', MIN_KEY, ['tyran']) / base.gardienne).toBeCloseTo(1.2, 2);
    expect(stat('brute', MIN_KEY, ['tyran'])).toBe(base.brute);
  });

  it('butin : 2 objets, 3 dans les temps, niveau 110 + 2 × clé', () => {
    expect(rollMythicLoot(5, false, ctx)).toHaveLength(2);
    const loot = rollMythicLoot(5, true, ctx);
    expect(loot).toHaveLength(3);
    for (const it of loot) expect(it.ilvl).toBe(120);
  });

  it('le pilote termine une clé +2 dans les temps', () => {
    const r = simulateDungeon(MIN_KEY, ['garnison'], 1, loadoutsFor(0));
    expect(r.completed).toBe(true);
    expect(r.turns).toBeLessThanOrEqual(DUNGEON.limit);
  }, 120_000);
});
