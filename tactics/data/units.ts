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
  /** Boss : tour où il entre en Rage (18 par défaut). */
  enrageAt?: number;
  /** Boss : taille de la jauge de Rupture (100 par défaut). */
  ruptureMax?: number;
}

// Héros : statistiques « à nu » ; l'équipement (data/items.ts) s'y ajoute.
// Ennemis : statistiques complètes (difficulté Héroïque).
export const TEMPLATES: Record<string, UnitTemplate> = {
  guerrier: {
    kind: 'guerrier', name: 'Guerrier', team: 'hero', role: 'tank',
    hp: 400, power: 60, armor: 0, move: 3,
    resource: { kind: 'rage', start: 0, max: 5 },
    abilities: ['heurt', 'defi', 'brise', 'bond', 'rempart', 'relever'],
    reactions: ['interposition', 'heurtInterruptif'], initiative: 40,
  },
  pretre: {
    kind: 'pretre', name: 'Prêtre', team: 'hero', role: 'healer',
    hp: 210, power: 65, armor: 0, move: 3,
    resource: { kind: 'mana', start: 100, max: 100 },
    abilities: ['egide', 'sentence', 'grace', 'fletrissure', 'sanctuaire', 'relever'],
    reactions: ['soinUrgence', 'egideReflexe'], initiative: 55,
  },
  voleur: {
    kind: 'voleur', name: 'Voleur', team: 'hero', role: 'melee',
    hp: 240, power: 80, armor: 0, move: 4,
    resource: { kind: 'combo', start: 0, max: 5 },
    abilities: ['frappe', 'entaille', 'execution', 'ruse', 'glissement', 'relever'],
    reactions: ['derobade', 'coupSec'], initiative: 35,
  },
  mage: {
    kind: 'mage', name: 'Mage', team: 'hero', role: 'ranged',
    hp: 190, power: 85, armor: 0, move: 3,
    resource: { kind: 'concentration', start: 1, max: 5 },
    abilities: ['trait', 'onde', 'eclat', 'tempete', 'transfert', 'relever'],
    reactions: ['dissipation', 'carapace'], initiative: 50,
  },
  chasseur: {
    kind: 'chasseur', name: 'Chasseur', team: 'hero', role: 'melee',
    hp: 260, power: 75, armor: 0, move: 4,
    resource: { kind: 'traque', start: 0, max: 5 },
    abilities: ['tirVise', 'taillade', 'harpon', 'piegeGlace', 'assautSauvage', 'relever', 'ordreGarde'],
    reactions: ['tirCouverture', 'bondArriere'], initiative: 45,
  },
  chaman: {
    kind: 'chaman', name: 'Chaman', team: 'hero', role: 'healer',
    hp: 220, power: 65, armor: 0, move: 3,
    resource: { kind: 'flux', start: 0, max: 5 },
    abilities: ['vagueSoins', 'totemSoin', 'totemEntrave', 'horion', 'chaineSoins', 'reflux', 'relever'],
    reactions: ['totemSalvateur', 'cisaille'], initiative: 52,
  },
  druide: {
    kind: 'druide', name: 'Druide', team: 'hero', role: 'healer',
    hp: 220, power: 65, armor: 0, move: 3,
    resource: { kind: 'seve', start: 0, max: 5 },
    abilities: ['bourgeon', 'seveVive', 'ronces', 'eclosion', 'bosquet', 'relever'],
    reactions: ['peauEcorce', 'renaissance'], initiative: 54,
  },
  paladin: {
    kind: 'paladin', name: 'Paladin', team: 'hero', role: 'tank',
    hp: 460, power: 60, armor: 0, move: 3,
    resource: { kind: 'zele', start: 0, max: 5 },
    abilities: ['marteauBeni', 'bouclierLance', 'solSacre', 'sermentGarde', 'rayonnement', 'changerAura', 'relever'],
    reactions: ['sacrifice', 'coupPommeau'], initiative: 42,
  },
  /** Totems du Chaman : PV dérivés de ceux de leur maître (K.totemHp). */
  totemSoin: { kind: 'totemSoin', name: 'Totem guérisseur', team: 'hero', role: 'pet', hp: 80, power: 0, armor: 0.3, move: 0, abilities: [], initiative: 999 },
  totemEntrave: { kind: 'totemEntrave', name: 'Totem d’entrave', team: 'hero', role: 'pet', hp: 80, power: 0, armor: 0.3, move: 0, abilities: [], initiative: 999 },
  /** Compagnon du Chasseur : statistiques dérivées de celles de son maître (K.fauveHp, K.fauvePower). */
  fauve: {
    kind: 'fauve', name: 'Fauve', team: 'hero', role: 'pet',
    hp: 100, power: 40, armor: 0.15, move: 4,
    abilities: ['morsure'], initiative: 999,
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
  // — Raid : Cœur du Brasier (statistiques de base ; le raid se joue en Normal) —
  geolier: {
    kind: 'geolier', name: 'Geôlier écarlate', team: 'enemy', role: 'boss',
    hp: 14500, power: 420, armor: 0.2, move: 2, speed: 0.85, boss: true, enrageAt: 25, ruptureMax: 150,
    abilities: ['frappeGeolier', 'chaineBrulante', 'marqueIsolement'], ai: 'boss', initiative: 50,
  },
  forgeronne: {
    kind: 'forgeronne', name: 'La Forgeronne', team: 'enemy', role: 'boss',
    hp: 11000, power: 270, armor: 0.2, move: 2, speed: 0.85, boss: true, enrageAt: 25, ruptureMax: 150,
    abilities: ['marteau', 'escarbilles'], ai: 'boss', initiative: 50,
  },
  soufflet: {
    kind: 'soufflet', name: 'Soufflet', team: 'enemy', role: 'enemy',
    hp: 900, power: 0, armor: 0.1, move: 0, abilities: [], ai: 'inerte', initiative: 999,
  },
  avatar: {
    kind: 'avatar', name: 'Avatar du Brasier', team: 'enemy', role: 'boss',
    hp: 12500, power: 120, armor: 0.2, move: 2, speed: 0.85, boss: true, enrageAt: 25, ruptureMax: 150,
    abilities: ['frappeAvatar', 'pouls', 'chaineBrulante', 'marqueIsolement', 'effondrement'], ai: 'boss', initiative: 50,
  },
};
