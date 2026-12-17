// Économie : Or, prix des bots, entretien, revente.
import type { Difficulty, Rarity } from '../engine/types';

export const BOT_PRICE = 300;
/** Entretien d'un bot, retiré des gains à la fin de la sortie. */
export const BOT_UPKEEP = { combat: 5, key: 15, raidBoss: 5 };
/** Bots offerts à la création du champion. */
export const FREE_BOTS = 3;
/** Statistiques d'un bot par rapport à un équipement standard au niveau du champion. */
export const BOT_SCALE = 0.9;

export const GOLD_WIN: Record<string, Record<Difficulty, number>> = {
  avantPoste: { normal: 30, heroique: 50 },
  forge: { normal: 30, heroique: 50 },
  gardienne: { normal: 80, heroique: 120 },
};

/** Or d'une clé Mythique+ terminée. */
export const keyGold = (level: number, inTime: boolean) => Math.round(20 * level * (inTime ? 1.5 : 1));

export const SELL_PRICE: Record<Rarity, number> = { commun: 5, inhabituel: 10, rare: 20, epique: 30, legendaire: 40 };

/** Solde après une sortie : gains moins entretien, jamais sous 0. */
export const settle = (gold: number, gains: number, upkeep: number) => Math.max(0, gold + gains - upkeep);
