// Raid à 6 : Cœur du Brasier (3 boss à la suite, difficulté Normal).
import type { EncounterDef } from '../engine/types';

export const RAID_SIZE = 6;
/** Renfort temporaire : statistiques −20 %. */
export const RENFORT_SCALE = 0.8;
/** Relèvements par boss pour tout le groupe (Relever et Renaissance compris). */
export const RAID_REVIVES = 3;

const SLOTS = {
  guerrier: { x: 6, y: 8 }, voleur: { x: 8, y: 8 }, chasseur: { x: 5, y: 9 },
  mage: { x: 9, y: 10 }, pretre: { x: 6, y: 11 }, druide: { x: 8, y: 11 }, chaman: { x: 4, y: 10 },
  paladin: { x: 7, y: 9 },
};

const MAP = [
  '..............',
  '..B........B..',
  '..............',
  '...#......#...',
  '..............',
  '..............',
  '..............',
  '..............',
  '...#......#...',
  '..............',
  '..B........B..',
  '..............',
];

export const RAID_BOSSES: EncounterDef[] = [
  {
    id: 'geolier', name: 'Le Geôlier écarlate', subtitle: 'Partagez la Chaîne brûlante, fuyez la Marque d’isolement.',
    width: 14, height: 12, map: MAP, heroes: SLOTS, boss: true, revives: RAID_REVIVES,
    enemies: [{ kind: 'geolier', pos: { x: 7, y: 3 } }],
  },
  {
    id: 'forgeronne', name: 'La Forgeronne', subtitle: 'Détruisez les Soufflets à l’autre bout de la salle pendant qu’on tient la Forgeronne.',
    width: 14, height: 12, map: MAP, heroes: SLOTS, boss: true, revives: RAID_REVIVES,
    enemies: [{ kind: 'forgeronne', pos: { x: 7, y: 3 } }],
    summonPoints: [{ x: 0, y: 6 }, { x: 13, y: 6 }, { x: 0, y: 0 }, { x: 13, y: 0 }],
  },
  {
    id: 'avatar', name: 'L’Avatar du Brasier', subtitle: 'Tenez sous le Pouls, cassez les Effondrements par la Rupture.',
    width: 14, height: 12, map: MAP, heroes: SLOTS, boss: true, revives: RAID_REVIVES,
    enemies: [{ kind: 'avatar', pos: { x: 7, y: 3 } }],
    summonPoints: [{ x: 0, y: 6 }, { x: 13, y: 6 }, { x: 0, y: 0 }, { x: 13, y: 0 }],
  },
];

export const RAID = { name: 'Cœur du Brasier', bosses: RAID_BOSSES };

/** Récompenses par boss : niveau d'objet, nombre d'objets, Or, chance de légendaire. */
export const RAID_REWARDS = [
  { ilvl: 118, count: 1, gold: 60, legendary: 0 },
  { ilvl: 118, count: 1, gold: 60, legendary: 0 },
  { ilvl: 121, count: 2, gold: 150, legendary: 0.15 },
];
