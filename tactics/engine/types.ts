// Types partagés du moteur de combat. Aucune dépendance au rendu.

export interface Pos { x: number; y: number }
export type Team = 'hero' | 'enemy';
export type Difficulty = 'normal' | 'heroique';
export type Tier = 'R' | 'N' | 'L';
export type ResourceKind = 'rage' | 'mana' | 'combo' | 'concentration' | 'traque' | 'flux' | 'seve' | 'zele';
export type UnitState = 'alive' | 'downed' | 'dead';

export type StatusId =
  | 'expose' | 'ralenti' | 'gele' | 'saignement' | 'provoque' | 'affaibli'
  | 'protege' | 'rempart' | 'garde' | 'grace' | 'vulnerable' | 'enrage' | 'esquive' | 'exalte' | 'veille' | 'regen' | 'ecorce' | 'chaine' | 'isolement' | 'attise' | 'auraRempart' | 'auraArdeur' | 'rayonnement' | 'sacrifice';

export interface Status {
  id: StatusId;
  turns: number;      // tours restants du porteur (décrément en fin de son tour)
  stacks?: number;
  value?: number;     // bouclier restant, soin différé, dégâts par cumul…
  sourceId?: string;
  seed?: number;      // Régénération du Bourgeon : nombre d'alliés sur lesquels elle saute à la floraison
}

export type TargetKind = 'enemy' | 'ally' | 'allyOrSelf' | 'self' | 'cell' | 'emptyCell' | 'downedAlly';
export type AreaKind = 'single' | 'square3' | 'cross' | 'adjacentSelf' | 'cone' | 'room' | 'cells' | 'diamond2' | 'square5' | 'square7';

export interface AbilityDef {
  id: string;
  name: string;
  desc: string;
  tier: Tier;
  cd?: number;
  cost?: number;            // coût en ressource signature
  range: number;
  target: TargetKind;
  area?: AreaKind;
  los?: boolean;            // ligne de vue requise (défaut : oui si portée > 1)
  cast?: number;            // tours d'incantation
  melee?: boolean;
  telegraphed?: boolean;    // attaque annoncée (déclenche Égide réflexe)
  homing?: boolean;         // la zone suit la cible jusqu'à la résolution
  free?: boolean;           // ordre gratuit : ne consomme ni l'action ni de temps
  icon: string;
}

export type ReactionTrigger = 'castStart' | 'allyAttacked' | 'selfAttacked' | 'allyLow' | 'enemyApproach' | 'allyDowned';

export interface ReactionDef {
  id: string;
  name: string;
  desc: string;
  trigger: ReactionTrigger;
  range: number;
  cost?: number;
  cd?: number;
  icon: string;
}

export interface Cast {
  abilityId: string;
  turnsLeft: number;
  cells: Pos[];
  targetId?: string;
}

export interface Intent {
  abilityId: string;
  targetId?: string;
  label: string;
  heavy?: boolean;
}

export interface Unit {
  id: string;
  name: string;
  team: Team;
  kind: string;
  role: 'tank' | 'healer' | 'melee' | 'ranged' | 'enemy' | 'boss' | 'pet';
  pos: Pos;
  hp: number;
  maxHp: number;
  power: number;
  armor: number;          // réduction (0..1)
  move: number;
  crit: number;
  haste: number;
  mastery: number;
  versa: number;
  speed: number;          // multiplicateur de coût en temps (ennemis)
  resource?: { kind: ResourceKind; cur: number; max: number };
  abilities: string[];
  reactions: string[];
  cooldowns: Record<string, number>;
  statuses: Status[];
  nextAt: number;
  armed: string | null;
  cast: Cast | null;
  state: UnitState;
  downedTurns: number;
  intent: Intent | null;
  rupture?: { cur: number; max: number };
  boss?: boolean;
  ai?: string;
  aiState: Record<string, number>;
  // état du tour en cours
  moved: boolean;
  actions: number;        // actions restantes
  usedTier: Tier | null;
  momentumUsed: boolean;
  sanctioned: boolean;
  turnCount: number;
  talents: string[];      // talents choisis (héros)
  perks: string[];        // effets d'objets épiques et légendaires
  pet?: boolean;          // invocation (compagnon, totem) : hors frise, ignorée par l'IA ennemie
  totem?: boolean;        // totem du Chaman : immobile, pulse au début du tour de son maître
  ownerId?: string;       // maître d'un compagnon
  petId?: string;         // compagnon d'un héros
  lastTargetId?: string;  // dernière cible attaquée (le compagnon la suit)
}

// ───────────── équipement ─────────────
export type Slot = 'arme' | 'armure' | 'bijou';
export type Rarity = 'commun' | 'inhabituel' | 'rare' | 'epique' | 'legendaire';
export type SecStat = 'crit' | 'haste' | 'mastery' | 'versa';

export interface Item {
  uid: string;
  cls: string;            // classe qui peut le porter
  slot: Slot;
  name: string;
  ilvl: number;
  rarity: Rarity;
  power?: number;         // Puissance (arme)
  hp?: number;            // Endurance convertie en PV (armure)
  armor?: number;         // réduction des dégâts (armure)
  stats: Partial<Record<SecStat, number>>;
  perk?: string;          // effet épique ou légendaire
}

/** Talents et objets portés par un héros au début du combat. */
export interface HeroLoadout {
  talents: string[];
  items: Item[];
  /** Bot : multiplicateur de toutes les statistiques (PV, Puissance, secondaires). */
  scale?: number;
  /** Champion d'ami : sa classe (la clé du groupe est alors « ami-<id> ») et son nom affiché. */
  kind?: string;
  name?: string;
  /** Niveau du champion (1 à 10) : limite les capacités, réactions, talents et légendaires ; 10 si absent. */
  level?: number;
}

export interface Zone {
  id: string;
  kind: 'fire' | 'sanctuaire' | 'grele' | 'piege' | 'ronces' | 'sacre' | 'alerte';
  cells: Pos[];
  expiresAt: number;
  value: number;
  ownerId: string;
  team: Team;
}

export interface EncounterDef {
  id: string;
  name: string;
  subtitle: string;
  width: number;
  height: number;
  map: string[];          // '.' sol, '#' pilier, 'B' brasero
  heroes: Record<string, Pos>;
  enemies: { kind: string; pos: Pos }[];
  summonPoints?: Pos[];
  /** Relèvements permis pour tout le groupe (Relever, Renaissance) ; illimité si absent. */
  revives?: number;
  boss?: boolean;
  /** Multiplicateur des PV et de la puissance des ennemis (combats de campagne). */
  enemyScale?: number;
  /** Limite de tours (temps de la frise, comme en Mythique+) : au-delà, défaite. */
  turnLimit?: number;
  /** Lignes de feu des braseros, annoncées un tour à l'avance, à tour de rôle ; dégâts bruts aux héros. */
  fireLines?: Pos[][];
  fireDamage?: number;
  /** Le boss s'enfuit (victoire) sous cette part de ses PV. */
  fleeAt?: number;
}

export interface BattleState {
  encounterId: string;
  width: number;
  height: number;
  blocked: boolean[];      // obstacles
  braziers: Pos[];
  units: Unit[];
  zones: Zone[];
  time: number;
  currentId: string | null;
  momentum: number;
  rng: number;
  outcome: 'ongoing' | 'victory' | 'defeat';
  turn: number;            // nombre total de tours joués
  seq: number;
  difficulty: Difficulty;
  mythic?: MythicMods;     // clé Mythique+ en cours
  downs: number;           // héros tombés à terre pendant ce combat
  /** Relèvements restants (Relever, Renaissance) ; illimité si absent. */
  revivesLeft?: number;
  /** Multiplicateur des ennemis propre à la rencontre (campagne). */
  enemyScale?: number;
  turnLimit?: number;
  fire?: { lines: Pos[][]; idx: number; dmg: number };
  fleeAt?: number;
}

export interface MythicMods { level: number; affixes: string[] }

export type BattleEvent =
  | { t: 'turnStart'; unitId: string }
  | { t: 'move'; unitId: string; path: Pos[] }
  | { t: 'teleport'; unitId: string; from: Pos; to: Pos }
  | { t: 'ability'; unitId: string; abilityId: string; target: Pos; targetId?: string }
  // ab : capacité ou effet à l'origine (compteur de dégâts) ; absorbedBy : lanceur du bouclier qui a absorbé
  | { t: 'damage'; sourceId: string | null; targetId: string; amount: number; absorbed: number; crit: boolean; hp: number; kind?: string; ab?: string; absorbedBy?: string }
  | { t: 'heal'; sourceId: string; targetId: string; amount: number; hp: number; ab?: string }
  | { t: 'shield'; sourceId: string; targetId: string; amount: number; ab?: string }
  | { t: 'dodge'; unitId: string }
  | { t: 'statusAdd'; unitId: string; status: StatusId; stacks?: number }
  | { t: 'statusRemove'; unitId: string; status: StatusId }
  | { t: 'combo'; unitId: string; label: string }
  | { t: 'castStart'; unitId: string; abilityId: string; cells: Pos[]; turns: number; targetId?: string }
  | { t: 'castResolve'; unitId: string; abilityId: string; cells: Pos[] }
  | { t: 'castCancel'; unitId: string }
  | { t: 'reaction'; unitId: string; reactionId: string; targetId?: string }
  | { t: 'interrupt'; unitId: string; targetId: string }
  | { t: 'sanction'; unitId: string; targetId: string }
  | { t: 'rupture'; unitId: string; cur: number; max: number }
  | { t: 'ruptureBreak'; unitId: string }
  | { t: 'resource'; unitId: string; cur: number }
  | { t: 'momentum'; value: number }
  | { t: 'downed'; unitId: string }
  | { t: 'revive'; unitId: string; hp: number }
  | { t: 'death'; unitId: string }
  | { t: 'zoneAdd'; zone: Zone }
  | { t: 'zoneRemove'; zoneId: string }
  | { t: 'summon'; unitId: string }
  | { t: 'respawn'; unitId: string; pos: Pos; hp: number }
  | { t: 'pulse'; unitId: string }
  | { t: 'despawn'; unitId: string }
  | { t: 'enrage'; unitId: string }
  | { t: 'intent'; unitId: string; intent: Intent | null }
  | { t: 'log'; text: string }
  | { t: 'end'; outcome: 'victory' | 'defeat' };

export interface PreviewEntry {
  unitId: string;
  kind: 'damage' | 'heal' | 'shield' | 'status';
  amount: number;
  crit?: boolean;
  label?: string;
}
