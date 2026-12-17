import type { AbilityDef, ReactionDef } from '../engine/types';

// Coefficients numériques des capacités (multiplicateurs de la Puissance).
export const K = {
  heurt: 0.8, brise: 1.0, sanctionZoC: 0.6,
  egide: 1.0, sentenceDmg: 0.7, sentenceHeal: 0.7, grace: 2.0, sanctuaireReduc: 0.4,
  frappe: 0.9, entaille: 0.4, saignementParCumul: 0.15, executionParPC: 0.45, executionParSaignement: 0.35,
  trait: 0.8, onde: 0.3, eclat: 0.9, eclatEclats: 0.5, tempete: 0.7, greleTick: 0.2,
  coupSec: 0.3, soinUrgence: 1.2, egideReflexe: 0.8, carapace: 0.8,
  reviveHp: 0.3, degatsParMana: 8,
  tirVise: 0.85, taillade: 0.55, harpon: 0.35, assaut: 1.5, assautSaignement: 1.5, morsure: 0.8, couverture: 0.5,
  fauveHp: 0.4, fauvePower: 0.6, fauveRetour: 3,
  vague: 1.3, chaine: 1.1, chaineRebond: 0.85, horion: 0.7, pulseSoin: 0.35, totemHp: 0.4, totemVie: 3, pierre: 0.15,
  regen: 0.4, regenTours: 3, seveVive: 1.1, seveViveRegen: 1.5, ronces: 0.25, eclosion: 1.2, ecorce: 0.3,
  aura: 0.1, auraRayonnement: 2, rayonnementReduc: 0.3, marteauBeni: 0.85, marteauSoin: 0.3, bouclierLance: 0.6, bouclierRebond: 0.6,
  solSacre: 0.3, solRadieuxSoin: 0.25, serment: 0.5, sacrifice: 0.5,
  // talents
  sanctuaireSoin: 0.35, sanctuaireReducApaisant: 0.2, bondBouclier: 0.8, riposte: 0.35,
  // ennemis
  coup: 1.0, coupLourd: 1.8, dague: 1.1, bouleDeFeu: 1.4, feuAuSol: 25, soinSombre: 1.2, voile: 0.8, traitCendre: 0.6,
  balayage: 1.6, embrasement: 1.0, frappeBoss: 1.3, eruption: 1.8,
  // raid
  frappeGeolier: 1.2, chaineBrulante: 5, isolement: 0.8, marteau: 1.3, escarbilles: 1.2, attise: 0.15,
  frappeAvatar: 1.3, pouls: 0.44, poulsHausse: 0.15, effondrement: 1.65,
};

export const ABILITIES: Record<string, AbilityDef> = {
  // — Guerrier Protection —
  heurt: { id: 'heurt', name: 'Heurt de bouclier', desc: 'Dégâts et Affaibli (2 tours).', tier: 'N', range: 1, target: 'enemy', melee: true, icon: 'shield' },
  defi: { id: 'defi', name: 'Défi', desc: "Provoque l'ennemi (2 tours) : il doit vous cibler.", tier: 'R', cd: 2, range: 3, target: 'enemy', icon: 'shout' },
  brise: { id: 'brise', name: 'Brise-armure', desc: 'Dégâts et Exposé (2 tours).', tier: 'N', cost: 2, range: 1, target: 'enemy', melee: true, icon: 'crack' },
  bond: { id: 'bond', name: 'Bond protecteur', desc: "Saute auprès d'un allié et le garde : vous prenez ses coups jusqu'à votre prochain tour.", tier: 'R', cd: 3, range: 4, target: 'ally', los: false, icon: 'leap' },
  rempart: { id: 'rempart', name: 'Rempart', desc: '−50 % de dégâts subis et zone de contrôle de rayon 2 jusqu’à la fin de votre prochain tour.', tier: 'L', cost: 3, range: 0, target: 'self', icon: 'wall' },
  // — Prêtre de prévention —
  egide: { id: 'egide', name: 'Égide', desc: 'Bouclier sur un allié (3 tours). Rend 1 Mana pour 8 dégâts absorbés.', tier: 'N', cost: 15, range: 4, target: 'allyOrSelf', icon: 'aegis' },
  sentence: { id: 'sentence', name: 'Sentence', desc: "Dégâts ; soigne l'allié le plus blessé à 4 cases ou moins.", tier: 'N', cost: 0, range: 4, target: 'enemy', icon: 'sun' },
  grace: { id: 'grace', name: 'Grâce différée', desc: 'Gros soin au début du prochain tour de l’allié.', tier: 'L', cost: 20, range: 4, target: 'allyOrSelf', icon: 'grace' },
  fletrissure: { id: 'fletrissure', name: 'Flétrissure', desc: 'Affaibli (2 tours) : la cible inflige −30 % de dégâts.', tier: 'N', cost: 8, range: 4, target: 'enemy', icon: 'wither' },
  sanctuaire: { id: 'sanctuaire', name: 'Sanctuaire', desc: 'Zone 3×3 : alliés −40 % de dégâts subis (2 tours).', tier: 'L', cost: 25, cd: 4, range: 4, target: 'cell', area: 'square3', icon: 'sanctum' },
  // — Voleur —
  frappe: { id: 'frappe', name: 'Frappe vicieuse', desc: 'Dégâts, +1 point de combo (+2 de flanc).', tier: 'N', range: 1, target: 'enemy', melee: true, icon: 'dagger' },
  entaille: { id: 'entaille', name: 'Entaille', desc: 'Saignement (cumul ×3), +1 point de combo (+2 de flanc).', tier: 'N', range: 1, target: 'enemy', melee: true, icon: 'bleed' },
  execution: { id: 'execution', name: 'Exécution', desc: 'Consomme les points de combo et les Saignements : gros dégâts.', tier: 'N', range: 1, target: 'enemy', melee: true, icon: 'execute' },
  ruse: { id: 'ruse', name: 'Ruse', desc: 'Exposé (2 tours) : le prochain coup subi est critique.', tier: 'R', cd: 2, range: 1, target: 'enemy', melee: true, icon: 'eye' },
  glissement: { id: 'glissement', name: 'Glissement', desc: 'Téléportation au flanc de la cible (à l’opposé d’un allié).', tier: 'R', cd: 3, range: 4, target: 'enemy', los: false, icon: 'shadow' },
  // — Mage Givre —
  trait: { id: 'trait', name: 'Trait de givre', desc: 'Dégâts et Ralenti. Sur une cible ralentie : Gelé.', tier: 'N', range: 6, target: 'enemy', icon: 'frostbolt' },
  onde: { id: 'onde', name: 'Onde glaciale', desc: 'Dégâts et Ralenti aux ennemis adjacents.', tier: 'N', cd: 3, range: 0, target: 'self', area: 'adjacentSelf', icon: 'nova' },
  eclat: { id: 'eclat', name: 'Éclat de glace', desc: 'Dégâts. Consomme Gelé : critique et éclats autour.', tier: 'N', cost: 2, range: 6, target: 'enemy', icon: 'shard' },
  tempete: { id: 'tempete', name: 'Tempête de grêle', desc: 'Incantation 1 tour. Zone 3×3 : dégâts, Ralenti, grêle 2 tours.', tier: 'L', cost: 3, range: 6, target: 'cell', area: 'square3', cast: 1, icon: 'storm' },
  transfert: { id: 'transfert', name: 'Transfert', desc: 'Téléportation (3 cases). Conserve la Concentration (sans en gagner ce tour).', tier: 'R', cd: 3, range: 3, target: 'emptyCell', los: false, icon: 'blink' },
  // — Chasseur de Survie —
  tirVise: { id: 'tirVise', name: 'Tir visé', desc: 'Dégâts à distance.', tier: 'N', range: 5, target: 'enemy', icon: 'bow' },
  taillade: { id: 'taillade', name: 'Taillade', desc: 'Coup de hachettes : dégâts et Saignement (cumul ×3).', tier: 'N', range: 1, target: 'enemy', melee: true, icon: 'axe' },
  harpon: { id: 'harpon', name: 'Harpon', desc: 'Petits dégâts à distance, puis vous vous projetez au contact de la cible.', tier: 'R', cd: 3, range: 4, target: 'enemy', icon: 'harpoon' },
  piegeGlace: { id: 'piegeGlace', name: 'Piège de glace', desc: 'Piège invisible (4 tours, 2 au maximum) : le premier ennemi qui marche dessus est Gelé. Sur un boss : Rupture.', tier: 'N', cd: 3, range: 4, target: 'emptyCell', icon: 'trap' },
  assautSauvage: { id: 'assautSauvage', name: 'Assaut sauvage', desc: 'Gros coup au corps à corps, ×1,5 si la cible saigne.', tier: 'L', cost: 3, range: 1, target: 'enemy', melee: true, icon: 'claw' },
  ordreGarde: { id: 'ordreGarde', name: 'Ordre : garder', desc: 'Ordre gratuit : le Fauve reste auprès de l’allié et attaque ses agresseurs. Sur l’allié déjà gardé : il repart chasser votre cible.', tier: 'R', range: 8, target: 'allyOrSelf', los: false, free: true, icon: 'paw' },
  morsure: { id: 'morsure', name: 'Morsure', desc: 'Attaque du Fauve.', tier: 'N', range: 1, target: 'enemy', melee: true, icon: 'claw' },
  // — Chaman des Marées —
  vagueSoins: { id: 'vagueSoins', name: 'Vague de soins', desc: 'Soin moyen sur un allié.', tier: 'N', range: 4, target: 'allyOrSelf', icon: 'heal' },
  totemSoin: { id: 'totemSoin', name: 'Totem guérisseur', desc: 'Totem (3 tours) : à chaque pulsation, soigne les alliés à 1 case (diagonales comprises). +1 Flux par pulsation.', tier: 'N', cd: 3, range: 3, target: 'emptyCell', icon: 'totem' },
  totemEntrave: { id: 'totemEntrave', name: 'Totem d’entrave', desc: 'Totem (3 tours) : à chaque pulsation, Ralentit les ennemis à 1 case (Gelé s’ils l’étaient déjà). +1 Flux par pulsation.', tier: 'N', cd: 4, range: 3, target: 'emptyCell', icon: 'totem' },
  horion: { id: 'horion', name: 'Horion', desc: 'Dégâts ; vos totems à 2 cases ou moins de la cible pulsent tout de suite.', tier: 'N', range: 4, target: 'enemy', icon: 'bolt' },
  chaineSoins: { id: 'chaineSoins', name: 'Chaîne de soins', desc: 'Soin qui rebondit sur jusqu’à 3 autres alliés à 2 cases ou moins du précédent (−15 % par rebond).', tier: 'L', cost: 3, range: 4, target: 'allyOrSelf', icon: 'heal' },
  reflux: { id: 'reflux', name: 'Reflux', desc: 'Fait éclater un de vos totems : 2 pulsations immédiates, puis il disparaît.', tier: 'R', cd: 3, range: 8, target: 'ally', los: false, icon: 'totem' },
  // — Druide du Renouveau —
  bourgeon: { id: 'bourgeon', name: 'Bourgeon', desc: 'Régénération (3 tours). À la floraison, elle saute une fois sur l’allié adjacent le plus blessé.', tier: 'N', range: 4, target: 'allyOrSelf', icon: 'leaf' },
  seveVive: { id: 'seveVive', name: 'Sève vive', desc: 'Soin direct, ×1,5 si la cible a une Régénération.', tier: 'N', range: 4, target: 'allyOrSelf', icon: 'heal' },
  ronces: { id: 'ronces', name: 'Ronces', desc: 'Zone 3×3 (2 tours) : un ennemi qui y entre ou y commence son tour subit de petits dégâts et est Ralenti (Gelé s’il l’était déjà).', tier: 'N', cd: 3, range: 4, target: 'cell', area: 'square3', icon: 'thorns' },
  eclosion: { id: 'eclosion', name: 'Éclosion', desc: 'Consomme la Régénération d’un allié : soin immédiat de ce qu’il lui restait, +20 %.', tier: 'R', cost: 2, range: 4, target: 'allyOrSelf', icon: 'leaf' },
  bosquet: { id: 'bosquet', name: 'Bosquet', desc: 'Régénération sur tous les alliés à 2 cases ou moins de la case choisie.', tier: 'L', cost: 4, cd: 5, range: 4, target: 'cell', area: 'diamond2', icon: 'leaf' },
  // — Paladin Gardien —
  marteauBeni: { id: 'marteauBeni', name: 'Marteau béni', desc: 'Dégâts au contact ; vous vous soignez de 30 % des dégâts infligés.', tier: 'N', range: 1, target: 'enemy', melee: true, icon: 'hammer' },
  bouclierLance: { id: 'bouclierLance', name: 'Bouclier lancé', desc: 'Dégâts et Provoqué (2 tours) ; rebondit sur un 2ᵉ ennemi à 2 cases ou moins de la cible (60 %, Provoqué aussi).', tier: 'N', cd: 2, range: 4, target: 'enemy', icon: 'shield' },
  solSacre: { id: 'solSacre', name: 'Sol sacré', desc: 'Zone 3×3 autour de vous (2 tours) : un ennemi qui y commence son tour subit des dégâts.', tier: 'N', cd: 3, range: 0, target: 'self', area: 'square3', icon: 'sun' },
  sermentGarde: { id: 'sermentGarde', name: 'Serment de garde', desc: 'Protégé (bouclier, 2 tours) sur vous et les alliés de votre aura.', tier: 'R', cost: 3, range: 0, target: 'self', icon: 'aegis' },
  rayonnement: { id: 'rayonnement', name: 'Rayonnement', desc: 'Jusqu’à la fin de votre prochain tour : effet de l’aura ×2, aura élargie d’1 case, et vous subissez −30 % de dégâts.', tier: 'L', cost: 5, range: 0, target: 'self', icon: 'sun' },
  changerAura: { id: 'changerAura', name: 'Changer d’aura', desc: 'Ordre gratuit, une fois par tour : passe de l’Aura de rempart (−10 % de dégâts subis) à l’Aura d’ardeur (+10 % de dégâts et de soins), ou l’inverse.', tier: 'R', cd: 1, range: 0, target: 'self', free: true, icon: 'aura' },
  // — Commun —
  relever: { id: 'relever', name: 'Relever', desc: 'Relève un allié à terre adjacent (30 % PV).', tier: 'N', range: 1, target: 'downedAlly', icon: 'hand' },

  // — Ennemis —
  coup: { id: 'coup', name: 'Coup', desc: 'Attaque au corps à corps.', tier: 'N', range: 1, target: 'enemy', melee: true, icon: 'sword' },
  coupLourd: { id: 'coupLourd', name: 'Coup lourd', desc: 'Attaque annoncée très puissante.', tier: 'N', range: 1, target: 'enemy', melee: true, telegraphed: true, icon: 'heavy' },
  dague: { id: 'dague', name: 'Dague', desc: 'Frappe la cible la plus fragile.', tier: 'N', range: 1, target: 'enemy', melee: true, icon: 'dagger' },
  bouleDeFeu: { id: 'bouleDeFeu', name: 'Boule de feu', desc: 'Incantation 1 tour. Suit sa cible : zone en croix autour d’elle, laisse du feu au sol. À interrompre !', tier: 'N', range: 6, target: 'enemy', area: 'cross', cast: 1, telegraphed: true, homing: true, icon: 'fire' },
  soinSombre: { id: 'soinSombre', name: 'Soin des cendres', desc: 'Incantation 1 tour. Soigne un allié.', tier: 'N', range: 5, target: 'ally', cast: 1, icon: 'heal' },
  voile: { id: 'voile', name: 'Voile de cendres', desc: 'Bouclier sur un allié.', tier: 'N', range: 5, target: 'ally', icon: 'aegis' },
  traitCendre: { id: 'traitCendre', name: 'Trait de cendre', desc: 'Attaque à distance.', tier: 'N', range: 5, target: 'enemy', icon: 'fire' },
  balayage: { id: 'balayage', name: 'Balayage', desc: 'Incantation 1 tour. Cône frontal dévastateur.', tier: 'N', range: 1, target: 'enemy', area: 'cone', cast: 1, telegraphed: true, icon: 'heavy' },
  embrasement: { id: 'embrasement', name: 'Embrasement', desc: 'Les cases marquées s’enflamment au tour suivant.', tier: 'N', range: 99, target: 'enemy', area: 'cells', cast: 1, telegraphed: true, icon: 'fire' },
  frappeBoss: { id: 'frappeBoss', name: 'Frappe des cendres', desc: 'Attaque au corps à corps.', tier: 'N', range: 1, target: 'enemy', melee: true, icon: 'sword' },
  // — Raid : Cœur du Brasier —
  frappeGeolier: { id: 'frappeGeolier', name: 'Fouet de chaînes', desc: 'Attaque au corps à corps.', tier: 'N', range: 1, target: 'enemy', melee: true, icon: 'sword' },
  chaineBrulante: { id: 'chaineBrulante', name: 'Chaîne brûlante', desc: 'Incantation 1 tour. Suit sa cible : gros dégâts répartis entre tous les héros à 1 case d’elle. Regroupez-vous pour les partager !', tier: 'N', range: 99, target: 'enemy', area: 'square3', cast: 1, telegraphed: true, homing: true, icon: 'fire' },
  marqueIsolement: { id: 'marqueIsolement', name: 'Marque d’isolement', desc: 'Le héros marqué brûle ses alliés à 2 cases ou moins à la fin de son prochain tour. Écartez-vous !', tier: 'N', range: 99, target: 'enemy', icon: 'fire' },
  marteau: { id: 'marteau', name: 'Marteau de forge', desc: 'Attaque au corps à corps.', tier: 'N', range: 1, target: 'enemy', melee: true, icon: 'sword' },
  escarbilles: { id: 'escarbilles', name: 'Escarbilles', desc: 'Incantation 1 tour. Suit sa cible : zone en croix autour d’elle.', tier: 'N', range: 99, target: 'enemy', area: 'cross', cast: 1, telegraphed: true, homing: true, icon: 'fire' },
  frappeAvatar: { id: 'frappeAvatar', name: 'Poing du Brasier', desc: 'Attaque au corps à corps.', tier: 'N', range: 1, target: 'enemy', melee: true, icon: 'sword' },
  pouls: { id: 'pouls', name: 'Pouls du Brasier', desc: 'Dégâts à tous les héros, plus forts à chaque Pouls.', tier: 'N', range: 99, target: 'self', area: 'room', icon: 'eruption' },
  effondrement: { id: 'effondrement', name: 'Effondrement', desc: 'Incantation 2 tours. Frappe toute la salle. Seule une Rupture complète l’annule.', tier: 'N', range: 99, target: 'self', area: 'room', cast: 2, telegraphed: true, icon: 'eruption' },
  eruption: { id: 'eruption', name: 'Éruption', desc: 'Incantation 2 tours. Frappe toute la salle. Seule une Rupture complète l’annule.', tier: 'N', range: 99, target: 'self', area: 'room', cast: 2, telegraphed: true, icon: 'eruption' },
};

export const REACTIONS: Record<string, ReactionDef> = {
  interposition: { id: 'interposition', name: 'Interposition', desc: 'Prend à sa place le prochain coup visant un allié adjacent.', trigger: 'allyAttacked', range: 1, icon: 'shield' },
  heurtInterruptif: { id: 'heurtInterruptif', name: 'Heurt interruptif', desc: 'Interrompt la prochaine incantation d’un ennemi au contact.', trigger: 'castStart', range: 1, icon: 'interrupt' },
  soinUrgence: { id: 'soinUrgence', name: "Soin d'urgence", desc: 'Soigne un allié (4 cases) qui passe sous 30 % de PV. 10 Mana.', trigger: 'allyLow', range: 4, cost: 10, icon: 'heal' },
  egideReflexe: { id: 'egideReflexe', name: 'Égide réflexe', desc: 'Bouclier sur un allié (4 cases) visé par une attaque annoncée. 10 Mana.', trigger: 'allyAttacked', range: 4, cost: 10, icon: 'aegis' },
  derobade: { id: 'derobade', name: 'Dérobade', desc: 'Esquive la prochaine attaque au corps à corps.', trigger: 'selfAttacked', range: 0, icon: 'dodge' },
  coupSec: { id: 'coupSec', name: 'Coup sec', desc: 'Interrompt la prochaine incantation d’un ennemi au contact.', trigger: 'castStart', range: 1, icon: 'interrupt' },
  dissipation: { id: 'dissipation', name: 'Dissipation', desc: 'Interrompt à distance (6 cases). Recharge 4 tours.', trigger: 'castStart', range: 6, cd: 4, icon: 'interrupt' },
  bondArriere: { id: 'bondArriere', name: 'Bond arrière', desc: 'Frappé au corps à corps : vous reculez de 2 cases après le coup et l’attaquant est Ralenti.', trigger: 'selfAttacked', range: 0, icon: 'dodge' },
  tirCouverture: { id: 'tirCouverture', name: 'Tir de couverture', desc: 'Quand un ennemi arrive au contact d’un allié (5 cases) : Tir visé gratuit à −50 %.', trigger: 'enemyApproach', range: 5, icon: 'bow' },
  totemSalvateur: { id: 'totemSalvateur', name: 'Totem salvateur', desc: 'Un allié (4 cases) passe sous 30 % de PV : un Totem guérisseur apparaît à côté de lui. Recharge 5 tours.', trigger: 'allyLow', range: 4, cd: 5, icon: 'heal' },
  cisaille: { id: 'cisaille', name: 'Cisaille', desc: 'Interrompt à distance (3 cases). Recharge 3 tours.', trigger: 'castStart', range: 3, cd: 3, icon: 'interrupt' },
  peauEcorce: { id: 'peauEcorce', name: 'Peau d’écorce', desc: 'Un allié (4 cases, vous compris) est attaqué : −30 % de dégâts sur ce coup. Recharge 3 tours.', trigger: 'allyAttacked', range: 4, cd: 3, icon: 'aegis' },
  renaissance: { id: 'renaissance', name: 'Renaissance', desc: 'Un allié (4 cases) tombe à terre : il se relève aussitôt (30 % PV). Une fois par combat.', trigger: 'allyDowned', range: 4, icon: 'heal' },
  sacrifice: { id: 'sacrifice', name: 'Sacrifice', desc: 'Un allié de votre aura est visé par une attaque annoncée : vous encaissez 50 % des dégâts à sa place. Recharge 3 tours.', trigger: 'allyAttacked', range: 2, cd: 3, icon: 'shield' },
  coupPommeau: { id: 'coupPommeau', name: 'Coup de pommeau', desc: 'Interrompt la prochaine incantation d’un ennemi au contact.', trigger: 'castStart', range: 1, icon: 'interrupt' },
  carapace: { id: 'carapace', name: 'Carapace de glace', desc: 'Bouclier de glace si vous êtes attaqué.', trigger: 'selfAttacked', range: 0, icon: 'ice' },
};

export const TIME_COST = { R: 60, N: 100, L: 140, wait: 70 } as const;
