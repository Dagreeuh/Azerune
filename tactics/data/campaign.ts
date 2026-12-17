// Campagne « Les Marches en feu » : chapitres, combats, compagnons et dialogues (GDD, « Campagne »).
import type { EncounterDef } from '../engine/types';
import { ENCOUNTERS } from './encounters';
import { RAID_BOSSES } from './raid';
import { TEMPLATES } from './units';

// ───────────────────────── personnages ─────────────────────────
export type Speaker = 'champion' | 'compagnon' | 'ysolde' | 'aubin' | 'nell' | 'hierophante' | 'gardienne' | 'geolier';
/** Côté de la boîte de dialogue : le groupe à gauche, les autres à droite (or : alliés, rouge : ennemis). */
export const CAST: Record<Exclude<Speaker, 'champion' | 'compagnon'>, { name: string; side: 'npc' | 'foe' }> = {
  ysolde: { name: 'Commandante Ysolde Ferrand', side: 'npc' },
  aubin: { name: 'Maître Aubin Grisecorne', side: 'npc' },
  nell: { name: 'Nell la Fouine', side: 'npc' },
  hierophante: { name: 'Hiérophante Cendrelame', side: 'foe' },
  gardienne: { name: 'La Gardienne des Cendres', side: 'foe' },
  geolier: { name: 'Le Geôlier écarlate', side: 'foe' },
};

/** Une réplique. Dans le texte : {nom} (pseudo du champion), {classe} (sa classe), {compagnon} (classe du compagnon). */
export interface Line { who: Speaker; text: string }

// ───────────────────────── compagnons ─────────────────────────
export type CompanionRole = 'tank' | 'healer' | 'dps';
export const ROLE_CLASSES: Record<CompanionRole, string[]> = {
  tank: ['guerrier', 'paladin'],
  healer: ['pretre', 'chaman', 'druide'],
  dps: ['voleur', 'mage', 'chasseur'],
};
export const COMPANION_ROLE_NAME: Record<CompanionRole, string> = { tank: 'un tank', healer: 'un soigneur', dps: 'un combattant' };
const roleOf = (kind: string): CompanionRole => (TEMPLATES[kind].role === 'tank' ? 'tank' : TEMPLATES[kind].role === 'healer' ? 'healer' : 'dps');

/** Rôles des 3 compagnons, dans l'ordre d'arrivée, selon le rôle du champion. */
export function companionRoles(main: string): CompanionRole[] {
  const r = roleOf(main);
  return r === 'tank' ? ['dps', 'healer', 'dps'] : r === 'healer' ? ['tank', 'dps', 'dps'] : ['tank', 'healer', 'dps'];
}

/** Réplique d'arrivée d'un compagnon, selon son rôle. */
export const COMPANION_GREETING: Record<CompanionRole, string> = {
  tank: 'Je me mets devant, vous frappez derrière. Si quelque chose doit prendre un coup, ce sera moi. C’est mon métier.',
  healer: 'Je soigne, vous évitez de mourir. Si chacun fait sa part, on rentrera tous.',
  dps: 'On m’a parlé d’un culte à découper en morceaux. Je n’allais pas rater ça.',
};

// ───────────────────────── chapitres et combats ─────────────────────────
export interface Chapter { n: number; title: string; levels: string; unlock: string; ready: boolean }
export const CHAPTERS: Chapter[] = [
  { n: 1, title: 'Le col des Marches', levels: '1 → 4', unlock: 'le mode Héroïque', ready: true },
  { n: 2, title: 'Le Bastion des Cendres', levels: '4 → 7', unlock: 'le Mythique+', ready: true },
  { n: 3, title: 'Les Profondeurs', levels: '7 → 10', unlock: 'le raid', ready: false },
];

export interface CampaignFight {
  id: string;
  chapter: number;
  /** Numéro dans la campagne (1 à 15). */
  n: number;
  title: string;
  /** Ce que le combat apprend. */
  lesson: string;
  encounter: EncounterDef;
  /** Héros dans le groupe. */
  size: number;
  /** Niveau gagné à la première victoire. */
  levelUp: boolean;
  /** Butin et Or de la première victoire : ceux de cette rencontre en Normal. */
  rewardAs: string;
  intro: Line[];
  outro: Line[];
  /** Répliques quand le boss passe sous 50 % de ses PV. */
  bossHalf?: Line[];
}

const camp = (base: EncounterDef, id: string, enemyScale: number): EncounterDef => ({ ...base, id, enemyScale });

const GUE: EncounterDef = {
  id: 'c1-gue', name: 'Le gué', subtitle: 'Deux éclaireurs du culte ont passé la rivière.', width: 10, height: 8,
  map: [
    '..........',
    '....#.....',
    '....#.....',
    '..........',
    '..........',
    '....#.....',
    '....#.....',
    '..........',
  ],
  heroes: { guerrier: { x: 2, y: 3 }, voleur: { x: 2, y: 4 }, pretre: { x: 0, y: 4 }, mage: { x: 0, y: 3 } },
  enemies: [{ kind: 'rodeur', pos: { x: 8, y: 1 } }, { kind: 'rodeur', pos: { x: 8, y: 6 } }],
};

const GUET: EncounterDef = {
  id: 'c1-guet', name: 'Le poste de guet', subtitle: 'Une brute et deux rôdeurs tiennent le poste.', width: 11, height: 9,
  map: [
    '...........',
    '.......#...',
    '...........',
    '.....#.....',
    '.........B.',
    '.....#.....',
    '...........',
    '.......#...',
    '...........',
  ],
  heroes: { guerrier: { x: 2, y: 4 }, voleur: { x: 2, y: 5 }, pretre: { x: 0, y: 4 }, mage: { x: 0, y: 3 } },
  enemies: [{ kind: 'brute', pos: { x: 8, y: 4 } }, { kind: 'rodeur', pos: { x: 9, y: 2 } }, { kind: 'rodeur', pos: { x: 9, y: 6 } }],
};

// ───────────────────────── chapitre 2 : cartes ─────────────────────────
const SLOTS4 = (y: number) => ({ guerrier: { x: 2, y }, voleur: { x: 2, y: y + 1 }, pretre: { x: 0, y: y + 1 }, mage: { x: 0, y } });

const RAVIN: EncounterDef = {
  id: 'c2-piste', name: 'Le ravin', subtitle: 'Des rôdeurs escortent les cendres vers l’est.', width: 12, height: 9,
  map: [
    '....##......',
    '.....#......',
    '............',
    '..#.....#...',
    '............',
    '..#.....#...',
    '............',
    '.....#......',
    '....##......',
  ],
  heroes: SLOTS4(4),
  enemies: [{ kind: 'rodeur', pos: { x: 10, y: 1 } }, { kind: 'rodeur', pos: { x: 9, y: 4 } }, { kind: 'rodeur', pos: { x: 10, y: 7 } }, { kind: 'pyromancien', pos: { x: 11, y: 4 } }],
};

const COUR: EncounterDef = {
  id: 'c2-acolytes', name: 'La cour du Bastion', subtitle: 'Deux acolytes soignent une brute et un pyromancien.', width: 12, height: 9,
  map: [
    '............',
    '.........B..',
    '...#........',
    '............',
    '............',
    '............',
    '...#........',
    '.........B..',
    '............',
  ],
  heroes: SLOTS4(3),
  enemies: [{ kind: 'brute', pos: { x: 8, y: 4 } }, { kind: 'acolyte', pos: { x: 10, y: 2 } }, { kind: 'acolyte', pos: { x: 10, y: 6 } }, { kind: 'pyromancien', pos: { x: 11, y: 4 } }],
};

const RITUEL: EncounterDef = {
  id: 'c2-rituel', name: 'La salle du rituel', subtitle: 'Arrêtez le rituel avant la fin de la limite de tours.', width: 13, height: 9,
  map: [
    '.............',
    '....#....B...',
    '.............',
    '.............',
    '.......#.....',
    '.............',
    '.............',
    '....#....B...',
    '.............',
  ],
  heroes: SLOTS4(4),
  enemies: [{ kind: 'brute', pos: { x: 8, y: 3 } }, { kind: 'pyromancien', pos: { x: 11, y: 2 } }, { kind: 'pyromancien', pos: { x: 11, y: 6 } }, { kind: 'acolyte', pos: { x: 12, y: 4 } }, { kind: 'rodeur', pos: { x: 9, y: 6 } }],
};

/** Colonnes du pont où les braseros font jaillir le feu, dans l'ordre. */
const PONT_LIGNES = [6, 9, 5, 8, 7, 10].map(x => Array.from({ length: 7 }, (_, y) => ({ x, y })).filter(p => !((p.y === 0 || p.y === 6) && (p.x === 3 || p.x === 10))));
const PONT: EncounterDef = {
  id: 'c2-pont', name: 'Le pont des braises', subtitle: 'Les braseros font jaillir des lignes de feu : quittez les cases rouges.', width: 14, height: 7,
  map: [
    '...B......B...',
    '..............',
    '......#.......',
    '..............',
    '.......#......',
    '..............',
    '...B......B...',
  ],
  heroes: SLOTS4(2),
  enemies: [{ kind: 'brute', pos: { x: 11, y: 3 } }, { kind: 'rodeur', pos: { x: 12, y: 1 } }, { kind: 'rodeur', pos: { x: 12, y: 5 } }, { kind: 'pyromancien', pos: { x: 13, y: 3 } }],
  fireLines: PONT_LIGNES,
  fireDamage: 60,
};

export const CAMPAIGN: CampaignFight[] = [
  {
    id: 'c1-gue', chapter: 1, n: 1, title: 'Escarmouche au gué', lesson: 'Déplacement, attaques, frise d’initiative', size: 2, levelUp: true, rewardAs: 'avantPoste',
    encounter: camp(GUE, 'c1-gue', 0.75),
    intro: [
      { who: 'ysolde', text: 'Vous êtes {nom} ? On m’a dit que vous saviez tenir une arme. Le culte du feu a passé le gué cette nuit : deux éclaireurs. Ramenez-les-moi, ou ce qu’il en restera.' },
      { who: 'compagnon', text: '{greeting}' },
      { who: 'aubin', text: 'Maître Aubin Grisecorne, érudit de la garde, et accessoirement le seul ici qui sait lire. La frise, en haut, dit qui agit et quand. À votre tour : un déplacement et une action, dans l’ordre que vous voulez.' },
      { who: 'aubin', text: 'Les actions Rapides vous font rejouer plus tôt, les Lourdes plus tard. Le temps est une arme, {classe}. Comme le reste.' },
    ],
    outro: [
      { who: 'ysolde', text: 'Deux éclaireurs si près du col. Ce n’est pas une patrouille, c’est un repérage.' },
      { who: 'champion', text: 'Un repérage pour quoi ?' },
      { who: 'ysolde', text: 'C’est ce que vous allez découvrir. Au poste de guet, demain à l’aube.' },
    ],
  },
  {
    id: 'c1-guet', chapter: 1, n: 2, title: 'Le poste de guet', lesson: 'Intentions ennemies, zone de contrôle, réactions', size: 3, levelUp: false, rewardAs: 'avantPoste',
    encounter: camp(GUET, 'c1-guet', 0.9),
    intro: [
      { who: 'ysolde', text: 'Le poste de guet ne répond plus. Une brute du culte s’y est installée, avec deux rôdeurs.' },
      { who: 'compagnon', text: '{greeting}' },
      { who: 'aubin', text: 'Chaque ennemi annonce son intention. La brute prépare un coup lourd ? Écartez sa cible, ou forcez-la à frapper le tank. Un ennemi au contact du tank qui frappe ailleurs, ou qui s’éloigne, le paie.' },
      { who: 'aubin', text: 'Les rôdeurs, eux, vont droit sur le plus fragile. Et si vous avez une réaction, armez-la avant de finir votre tour (Q ou E) : elle se déclenchera toute seule.' },
    ],
    outro: [
      { who: 'compagnon', text: 'Il y a des cendres partout. Fraîches. Ils ont brûlé quelque chose ici.' },
      { who: 'aubin', text: 'Les registres des Marches. Quelqu’un cherche quelque chose sous ces montagnes, et ne veut pas qu’on sache quoi.' },
      { who: 'ysolde', text: 'Alors on le trouvera avant eux.' },
    ],
  },
  {
    id: 'c1-avantposte', chapter: 1, n: 3, title: 'Pluie de cendres', lesson: 'Cases menacées, feu au sol, priorités', size: 4, levelUp: true, rewardAs: 'avantPoste',
    encounter: camp(ENCOUNTERS.avantPoste, 'c1-avantposte', 0.95),
    intro: [
      { who: 'ysolde', text: 'L’avant-poste du culte est à une heure de marche : pyromanciens, acolyte, brute. Le groupe est au complet, c’est le moment.' },
      { who: 'compagnon', text: '{greeting}' },
      { who: 'aubin', text: 'Les cases rouges annoncent une attaque : ne restez pas dessus. Le feu au sol brûle quiconque s’y attarde. Et tuez l’acolyte tôt : il soigne les autres.' },
    ],
    outro: [
      { who: 'aubin', text: 'Une lettre, sur l’acolyte. Signée d’une flamme : le Hiérophante Cendrelame.' },
      { who: 'ysolde', text: 'Le Hiérophante… On le croyait mort depuis dix ans.' },
      { who: 'aubin', text: 'Les fanatiques ont rarement le bon goût de rester morts.' },
    ],
  },
  {
    id: 'c1-forge', chapter: 1, n: 4, title: 'Les incantateurs', lesson: 'Incantations et interruptions', size: 4, levelUp: false, rewardAs: 'forge',
    encounter: camp(ENCOUNTERS.forge, 'c1-forge', 0.95),
    intro: [
      { who: 'ysolde', text: 'La forge du culte alimente leurs braseros. Elle est gardée par des incantateurs.' },
      { who: 'aubin', text: 'Une boule de feu se prépare un tour à l’avance, et elle suit sa cible. Interrompez le lanceur, ou écartez sa cible des autres pour qu’elle brûle seule.' },
      { who: 'champion', text: 'Et si on n’y arrive pas ?' },
      { who: 'aubin', text: 'Alors on court. C’est aussi une tactique. Très ancienne, très éprouvée.' },
    ],
    outro: [
      { who: 'aubin', text: 'Les fourneaux sont froids. Ils n’en ont plus besoin : quelque chose d’autre chauffe la montagne.' },
      { who: 'ysolde', text: 'Le sanctuaire des Cendres. Leur gardienne y veille. On y va.' },
    ],
  },
  {
    id: 'c1-gardienne', chapter: 1, n: 5, title: 'La Gardienne des Cendres', lesson: 'Boss : jauge de Rupture', size: 4, levelUp: true, rewardAs: 'gardienne',
    encounter: camp(ENCOUNTERS.gardienne, 'c1-gardienne', 0.95),
    intro: [
      { who: 'gardienne', text: 'Des pas dans mon sanctuaire. Des pas qui ne brûlent pas encore.' },
      { who: 'aubin', text: 'Regardez sa jauge de Rupture. Interruptions et contrôles la remplissent ; pleine, elle brise son incantation. Son Éruption ne s’arrête que comme ça.' },
      { who: 'champion', text: 'Et si on la rate ?' },
      { who: 'aubin', text: 'Alors vous découvrirez ce que « toute la salle » veut dire.' },
    ],
    bossHalf: [
      { who: 'hierophante', text: 'Tu marches sur mes braises, {classe}. Chaque flamme que tu étouffes nourrit celle qui vient.' },
      { who: 'champion', text: 'Alors j’en éteindrai autant qu’il faudra.' },
      { who: 'gardienne', text: 'Maître… prêtez-moi votre feu !' },
    ],
    outro: [
      { who: 'aubin', text: 'Elle se consume… Non. Elle se transmet. Regardez les cendres : elles s’envolent vers l’est.' },
      { who: 'hierophante', text: 'Merci, {nom}. Tu as libéré ce que je n’osais pas prendre. Rendez-vous au Bastion.' },
      { who: 'ysolde', text: 'Le Bastion des Cendres… Il nous faudra une éclaireuse. Je connais quelqu’un. Elle ne va pas vous plaire.' },
      { who: 'aubin', text: 'Elle ne plaît à personne. C’est pour ça qu’elle est encore en vie.' },
    ],
  },
  // ───────────────────────── chapitre 2 : le Bastion des Cendres ─────────────────────────
  {
    id: 'c2-piste', chapter: 2, n: 6, title: 'Sur la piste', lesson: 'Protéger le soigneur : les rôdeurs visent le plus fragile', size: 4, levelUp: false, rewardAs: 'forge',
    encounter: camp(RAVIN, 'c2-piste', 1.15),
    intro: [
      { who: 'nell', text: 'Alors c’est vous, le groupe dont tout le monde parle ? Je vous imaginais plus grands. Nell. On m’appelle la Fouine, et non, ce n’est pas affectueux.' },
      { who: 'ysolde', text: 'Nell connaît chaque sentier jusqu’au Bastion. Elle connaît aussi chaque prix, alors je l’ai payée d’avance.' },
      { who: 'nell', text: 'Les cendres filent vers l’est, et des rôdeurs les escortent. Ils iront chercher votre soigneur en premier. C’est ce que je ferais.' },
      { who: 'aubin', text: 'Gardez le soigneur derrière le tank, et le tank entre eux et lui. Un rôdeur qui doit contourner un pilier passe son tour à marcher.' },
    ],
    outro: [
      { who: 'nell', text: 'Pas mal. Vous avez gardé tous vos membres, c’est déjà mieux que la dernière équipe.' },
      { who: 'champion', text: 'La dernière équipe ?' },
      { who: 'nell', text: 'Je ne parle pas des morts, ça porte malheur. Le Bastion est derrière la crête.' },
    ],
  },
  {
    id: 'c2-acolytes', chapter: 2, n: 7, title: 'Les acolytes', lesson: 'Priorités, Affaibli, couper les soins ennemis', size: 4, levelUp: true, rewardAs: 'forge',
    encounter: camp(COUR, 'c2-acolytes', 1.3),
    intro: [
      { who: 'nell', text: 'La cour du Bastion. Deux acolytes : tant qu’ils prient, ils recousent leurs amis plus vite que vous ne les découpez.' },
      { who: 'aubin', text: 'Priorité aux acolytes. Interrompez leurs soins, affaiblissez la brute pour qu’elle frappe moins fort, et ne vous acharnez pas sur ce qui guérit.' },
      { who: 'champion', text: 'Frapper d’abord ceux qui soignent. Noté.' },
      { who: 'nell', text: 'Ne le répétez pas trop fort devant votre soigneur.' },
    ],
    outro: [
      { who: 'ysolde', text: 'La cour est à nous. Les portes intérieures sont scellées, et derrière, on chante.' },
      { who: 'aubin', text: 'Ce n’est pas un chant. C’est un compte à rebours.' },
    ],
  },
  {
    id: 'c2-rituel', chapter: 2, n: 8, title: 'Course contre la montre', lesson: 'Limite de tours : préparation au Mythique+', size: 4, levelUp: false, rewardAs: 'forge',
    encounter: { ...camp(RITUEL, 'c2-rituel', 1.2), turnLimit: 16 },
    intro: [
      { who: 'aubin', text: 'Le rituel est en cours. La barre de tours, à droite, dit combien de temps il vous reste. Au-delà, il sera achevé.' },
      { who: 'nell', text: 'Et « achevé », dans la bouche d’un culte du feu, ce n’est jamais une bonne nouvelle.' },
      { who: 'ysolde', text: 'Pas de détour, pas d’hésitation. Les actions Rapides vous font rejouer plus tôt : c’est le moment de vous en souvenir.' },
    ],
    outro: [
      { who: 'aubin', text: 'Interrompu à temps. Enfin, presque : quelqu’un a déjà emporté ce qu’ils invoquaient.' },
      { who: 'nell', text: 'Des traces vers le pont des braises. Lourdes. Avec des chaînes.' },
      { who: 'ysolde', text: 'Le Geôlier. Évidemment.' },
    ],
  },
  {
    id: 'c2-pont', chapter: 2, n: 9, title: 'Le pont des braises', lesson: 'Terrain dangereux : lignes de feu annoncées', size: 4, levelUp: true, rewardAs: 'forge',
    encounter: camp(PONT, 'c2-pont', 1.3),
    intro: [
      { who: 'nell', text: 'Le pont des braises. Les braseros crachent une ligne de feu, toujours un tour après s’être allumés. Les cases rouges, c’est là qu’il va tomber.' },
      { who: 'aubin', text: 'Lisez le sol comme vous lisez les intentions ennemies. Le feu prévient toujours. Contrairement aux gens.' },
      { who: 'champion', text: 'Et les cultistes ?' },
      { who: 'nell', text: 'Eux, leur feu ne les brûle pas. Injuste, je sais.' },
    ],
    outro: [
      { who: 'ysolde', text: 'Le Geôlier est au bout du pont, dans la prison du Bastion. Il garde quelque chose, ou quelqu’un.' },
      { who: 'nell', text: 'Les deux. C’est un geôlier.' },
    ],
  },
  {
    id: 'c2-geolier', chapter: 2, n: 10, title: 'Le Geôlier écarlate', lesson: 'Boss : se grouper sous la Chaîne, s’écarter de la Marque', size: 4, levelUp: true, rewardAs: 'gardienne',
    encounter: { ...camp(RAID_BOSSES[0], 'c2-geolier', 0.58), revives: undefined, fleeAt: 0.3, subtitle: 'Groupez-vous sous la Chaîne brûlante, écartez-vous de la Marque. Il s’enfuit à 30 % de ses PV.' },
    intro: [
      { who: 'geolier', text: 'Encore des prisonniers. Le maître sera content : il n’y en a jamais assez pour le Brasier.' },
      { who: 'aubin', text: 'Sa Chaîne brûlante se partage entre les héros proches de sa cible : groupez-vous pour l’encaisser. Sa Marque d’isolement, elle, frappe les voisins du marqué : écartez-vous de lui.' },
      { who: 'ysolde', text: 'Se grouper, s’écarter. Il suffit de ne pas se tromper de moment.' },
    ],
    bossHalf: [
      { who: 'geolier', text: 'Vous brisez mes chaînes ? J’en ai d’autres. Le maître en forge chaque nuit.' },
      { who: 'champion', text: 'Alors on viendra voir la forge.' },
    ],
    outro: [
      { who: 'geolier', text: 'Le rituel a commencé, {classe}. Vous arrivez trop tard, comme tous les autres.' },
      { who: 'hierophante', text: 'Laisse-les, Geôlier. Qu’ils descendent. Le Brasier a faim de ceux qui croient pouvoir l’éteindre.' },
      { who: 'nell', text: 'Il a filé par les sous-sols. Le Bastion en est truffé : je peux vous y guider. Contre un supplément.' },
      { who: 'aubin', text: 'Ses couloirs se repeuplent chaque nuit. De quoi s’entraîner, chrono en main : c’est ce que les vétérans appellent le Mythique+.' },
    ],
  },
];

export const FIGHT_BY_ID: Record<string, CampaignFight> = Object.fromEntries(CAMPAIGN.map(f => [f.id, f]));
/** Rencontres de campagne, par identifiant (pour le moteur et le rendu). */
export const CAMPAIGN_ENCOUNTERS: Record<string, EncounterDef> = Object.fromEntries(CAMPAIGN.map(f => [f.id, f.encounter]));
/** Dernier combat de chaque chapitre : sa victoire débloque un mode. */
export const CHAPTER_END: Record<number, string> = { 1: 'c1-gardienne', 2: 'c2-geolier' };
