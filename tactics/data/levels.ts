// Niveaux de champion (1 à 10) : ils ne donnent pas de puissance, ils débloquent le kit (GDD, « Campagne »).
import { TEMPLATES } from './units';

export const MAX_LEVEL = 10;

/** Toujours disponibles : Relever et les ordres gratuits. */
const ALWAYS = ['relever', 'ordreGarde', 'changerAura'];
/** Capacités de classe débloquées selon le niveau : 3 au départ, 4ᵉ au niv. 3, ultime au niv. 6, dernière au niv. 8. */
const ABILITY_COUNT = (level: number) => (level >= 8 ? 6 : level >= 6 ? 5 : level >= 3 ? 4 : 3);
/** Réactions : la 1ʳᵉ au niv. 2 (l'interruption quand la classe en a une), la 2ᵉ au niv. 5. */
const REACTION_COUNT = (level: number) => (level >= 5 ? 2 : level >= 2 ? 1 : 0);
const INTERRUPTS = ['heurtInterruptif', 'coupSec', 'dissipation', 'cisaille', 'coupPommeau'];
/** Rangs de talents : 1 au niv. 4, 2 au niv. 7, 3 au niv. 10. */
export const TALENT_LEVELS = [4, 7, 10];
/** Effets des légendaires actifs à partir de ce niveau. */
export const LEGENDARY_LEVEL = 8;

export interface LevelUnlock { level: number; text: string }
/** Ce que chaque niveau débloque (affichage). */
export const LEVEL_TEXT: Record<number, string> = {
  1: '3 capacités, Relever et les ordres gratuits',
  2: '1re réaction',
  3: '4e capacité',
  4: 'Talents : rang 1',
  5: '2e réaction',
  6: 'Capacité ultime',
  7: 'Talents : rang 2',
  8: 'Dernière capacité et effets des légendaires',
  9: 'Spé modifiable',
  10: 'Talents : rang 3 — kit complet',
};

/** Capacités de classe dans l'ordre de déblocage (sans Relever ni les ordres gratuits). */
export const classAbilities = (kind: string) => TEMPLATES[kind].abilities.filter(a => !ALWAYS.includes(a));

/** Réactions dans l'ordre de déblocage : l'interruption d'abord. */
export function reactionOrder(kind: string): string[] {
  const r = [...(TEMPLATES[kind].reactions ?? [])];
  return [...r.filter(x => INTERRUPTS.includes(x)), ...r.filter(x => !INTERRUPTS.includes(x))];
}

/** Kit d'un héros au niveau donné (ordre de la barre d'actions conservé). */
export function kitAt(kind: string, level: number): { abilities: string[]; reactions: string[]; talentRanks: number; legendary: boolean } {
  const t = TEMPLATES[kind];
  const open = new Set(classAbilities(kind).slice(0, ABILITY_COUNT(level)));
  const reac = new Set(reactionOrder(kind).slice(0, REACTION_COUNT(level)));
  return {
    abilities: t.abilities.filter(a => ALWAYS.includes(a) || open.has(a)),
    reactions: (t.reactions ?? []).filter(r => reac.has(r)),
    talentRanks: TALENT_LEVELS.filter(l => level >= l).length,
    legendary: level >= LEGENDARY_LEVEL,
  };
}

/** Niveau auquel une capacité ou une réaction se débloque (1 si toujours disponible). */
export function unlockLevel(kind: string, id: string): number {
  for (let l = 1; l <= MAX_LEVEL; l++) {
    const k = kitAt(kind, l);
    if (k.abilities.includes(id) || k.reactions.includes(id)) return l;
  }
  return MAX_LEVEL + 1;
}
