import type { ResourceKind, Unit } from '../engine/types';

export interface UnitTemplate {
  kind: string;
  name: string;
  team: 'hero' | 'enemy';
  role: Unit['role'];
  hp: number;
  power: number;
  armor: number;
  move: number;
  crit?: number;
  haste?: number;
  mastery?: number;
  versa?: number;
  speed?: number;
  resource?: { kind: ResourceKind; start: number; max: number };
  abilities: string[];
  reactions?: string[];
  ai?: string;
  boss?: boolean;
  initiative: number;   // position de départ sur la frise (plus bas = plus tôt)
}

// Équipement fixe pour le prototype : les stats ci-dessous l'incluent.
export const TEMPLATES: Record<string, UnitTemplate> = {
  guerrier: {
    kind: 'guerrier', name: 'Guerrier', team: 'hero', role: 'tank',
    hp: 460, power: 80, armor: 0.35, move: 3, crit: 10, haste: 0, mastery: 20, versa: 10,
    resource: { kind: 'rage', start: 0, max: 5 },
    abilities: ['heurt', 'defi', 'brise', 'bond', 'rempart', 'relever'],
    reactions: ['interposition', 'heurtInterruptif'], initiative: 40,
  },
  pretre: {
    kind: 'pretre', name: 'Prêtre', team: 'hero', role: 'healer',
    hp: 270, power: 85, armor: 0.1, move: 3, crit: 10, haste: 15, mastery: 20, versa: 5,
    resource: { kind: 'mana', start: 100, max: 100 },
    abilities: ['egide', 'sentence', 'grace', 'fletrissure', 'sanctuaire', 'relever'],
    reactions: ['soinUrgence', 'egideReflexe'], initiative: 55,
  },
  voleur: {
    kind: 'voleur', name: 'Voleur', team: 'hero', role: 'melee',
    hp: 300, power: 100, armor: 0.15, move: 4, crit: 25, haste: 10, mastery: 15, versa: 5,
    resource: { kind: 'combo', start: 0, max: 5 },
    abilities: ['frappe', 'entaille', 'execution', 'ruse', 'glissement', 'relever'],
    reactions: ['derobade', 'coupSec'], initiative: 35,
  },
  mage: {
    kind: 'mage', name: 'Mage', team: 'hero', role: 'ranged',
    hp: 250, power: 105, armor: 0.05, move: 3, crit: 15, haste: 5, mastery: 20, versa: 5,
    resource: { kind: 'concentration', start: 1, max: 5 },
    abilities: ['trait', 'onde', 'eclat', 'tempete', 'transfert', 'relever'],
    reactions: ['dissipation', 'carapace'], initiative: 50,
  },

  brute: {
    kind: 'brute', name: 'Brute', team: 'enemy', role: 'enemy',
    hp: 560, power: 95, armor: 0.25, move: 3, speed: 1.1, abilities: ['coup', 'coupLourd'], ai: 'brute', initiative: 60,
  },
  pyromancien: {
    kind: 'pyromancien', name: 'Pyromancien', team: 'enemy', role: 'enemy',
    hp: 290, power: 110, armor: 0.05, move: 3, abilities: ['bouleDeFeu'], ai: 'pyro', initiative: 45,
  },
  rodeur: {
    kind: 'rodeur', name: 'Rôdeur', team: 'enemy', role: 'enemy',
    hp: 320, power: 105, armor: 0.1, move: 5, speed: 0.9, abilities: ['dague'], ai: 'rodeur', initiative: 30,
  },
  acolyte: {
    kind: 'acolyte', name: 'Acolyte', team: 'enemy', role: 'enemy',
    hp: 290, power: 80, armor: 0.05, move: 3, abilities: ['soinSombre', 'voile', 'traitCendre'], ai: 'acolyte', initiative: 65,
  },
  gardienne: {
    kind: 'gardienne', name: 'Gardienne des Cendres', team: 'enemy', role: 'boss',
    hp: 3800, power: 120, armor: 0.2, move: 2, speed: 0.8, boss: true,
    abilities: ['balayage', 'embrasement', 'frappeBoss', 'eruption'], ai: 'boss', initiative: 50,
  },
};
