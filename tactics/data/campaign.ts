// Campagne « Les Marches en feu » : chapitres, combats, compagnons et dialogues (GDD, « Campagne »).
import type { EncounterDef } from '../engine/types';
import { ENCOUNTERS } from './encounters';
import { TEMPLATES } from './units';

// ───────────────────────── personnages ─────────────────────────
export type Speaker = 'champion' | 'compagnon' | 'ysolde' | 'aubin' | 'nell' | 'hierophante' | 'gardienne';
/** Côté de la boîte de dialogue : le groupe à gauche, les autres à droite (or : alliés, rouge : ennemis). */
export const CAST: Record<Exclude<Speaker, 'champion' | 'compagnon'>, { name: string; side: 'npc' | 'foe' }> = {
  ysolde: { name: 'Commandante Ysolde Ferrand', side: 'npc' },
  aubin: { name: 'Maître Aubin Grisecorne', side: 'npc' },
  nell: { name: 'Nell la Fouine', side: 'npc' },
  hierophante: { name: 'Hiérophante Cendrelame', side: 'foe' },
  gardienne: { name: 'La Gardienne des Cendres', side: 'foe' },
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
  { n: 2, title: 'Le Bastion des Cendres', levels: '4 → 7', unlock: 'le Mythique+', ready: false },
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
];

export const FIGHT_BY_ID: Record<string, CampaignFight> = Object.fromEntries(CAMPAIGN.map(f => [f.id, f]));
/** Rencontres de campagne, par identifiant (pour le moteur et le rendu). */
export const CAMPAIGN_ENCOUNTERS: Record<string, EncounterDef> = Object.fromEntries(CAMPAIGN.map(f => [f.id, f.encounter]));
/** Dernier combat de chaque chapitre : sa victoire débloque un mode. */
export const CHAPTER_END: Record<number, string> = { 1: 'c1-gardienne' };
