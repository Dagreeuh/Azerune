// Mythique+ : donjon, niveaux de clé, affixes, limite de tours.

export interface AffixDef { id: string; name: string; desc: string }

export const AFFIXES: Record<string, AffixDef> = {
  garnison: { id: 'garnison', name: 'Garnison', desc: 'Les ennemis (hors boss) ont +20 % de PV et de dégâts.' },
  tyran: { id: 'tyran', name: 'Tyran', desc: 'Les boss ont +20 % de PV et de dégâts.' },
  exaltation: { id: 'exaltation', name: 'Exaltation', desc: 'Quand un ennemi meurt, les ennemis à 3 cases ou moins gagnent +15 % de puissance (cumulable).' },
  braises: { id: 'braises', name: 'Braises', desc: 'Un ennemi mort laisse du feu sur sa case et les cases voisines pendant 2 tours.' },
  ferveur: { id: 'ferveur', name: 'Ferveur du culte', desc: 'Les ennemis jouent 15 % plus souvent sur la frise.' },
};
const ROTATING = ['exaltation', 'braises', 'ferveur'];

export const DUNGEON = {
  id: 'bastion',
  name: 'Bastion des Cendres',
  rooms: ['avantPoste', 'forge', 'gardienne'],
  /** Limite de tours (1 tour = 100 unités de temps de la frise), calibrée au simulateur. */
  limit: 42,
  deathPenalty: 3,      // tours ajoutés par héros à terre
  wipePenalty: 10,      // tours ajoutés quand le groupe tombe
};

export const TIME_PER_TURN = 100;
export const MIN_KEY = 2;

/** Multiplicateur de PV et de puissance des ennemis selon le niveau de clé, appliqué sur la base Normal
 *  (avec l'affixe Garnison ou Tyran, une clé +2 équivaut à peu près à l'Héroïque). */
export const keyScale = (level: number) => 1 + 0.08 * (level - MIN_KEY);

/** Affixes d'une clé : Garnison ou Tyran en alternance, puis 1 ou 2 affixes tirés au sort. */
export function rollAffixes(level: number, keyIndex: number, r: () => number = Math.random): string[] {
  const out = [keyIndex % 2 === 0 ? 'garnison' : 'tyran'];
  const pool = [...ROTATING];
  const extra = level >= 7 ? 2 : level >= 4 ? 1 : 0;
  for (let i = 0; i < extra; i++) out.push(pool.splice(Math.floor(r() * pool.length), 1)[0]);
  return out;
}

/** Évolution de la clé selon le temps total (en tours). */
export function keyDelta(turns: number, limit = DUNGEON.limit): number {
  if (turns > limit) return -1;
  return turns <= limit * 0.8 ? 2 : 1;
}

/** Tours consommés par un combat : temps de la frise + pénalité par héros à terre. */
export const roomTurns = (s: { time: number; downs: number }) => s.time / TIME_PER_TURN + s.downs * DUNGEON.deathPenalty;

export const dungeonIlvl = (level: number) => 110 + 2 * level;
