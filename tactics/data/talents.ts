// Talents : 3 rangs de 2 choix par spé. Chaque talent modifie une capacité existante, avec un gain et un prix.

export interface TalentDef {
  id: string;
  name: string;
  desc: string;
  ability: string;   // capacité ou réaction modifiée (affichée dans son info-bulle)
}

type Rank = [TalentDef, TalentDef];

export const TALENTS: Record<string, Rank[]> = {
  // Rang 1 : ressource · Rang 2 : contrôle (A) / protection (B) · Rang 3 : cible unique (A) / groupe (B).
  // Chaque talent a un gain et un prix.
  guerrier: [
    [
      { id: 'colereContenue', name: 'Colère contenue', ability: 'rempart', desc: 'Rage maximale : 7. Prix : ne gagne de la Rage que sur les coups au corps à corps.' },
      { id: 'sangChaud', name: 'Sang chaud', ability: 'heurt', desc: 'Heurt de bouclier donne +1 Rage. Prix : Rage maximale 3.' },
    ],
    [
      { id: 'defiRetentissant', name: 'Défi retentissant', ability: 'defi', desc: 'Défi provoque aussi tous les ennemis à 2 cases ou moins du Guerrier. Prix : recharge 4 tours au lieu de 2.' },
      { id: 'bondSalvateur', name: 'Bond salvateur', ability: 'bond', desc: 'Bond protecteur donne aussi Protégé à l’allié. Prix : devient une action Normale au lieu de Rapide.' },
    ],
    [
      { id: 'briseCrane', name: 'Brise-crâne', ability: 'brise', desc: 'Brise-armure inflige +60 % de dégâts et +20 de Rupture. Prix : coûte 3 Rage.' },
      { id: 'rempartVengeur', name: 'Rempart vengeur', ability: 'rempart', desc: 'Pendant Rempart, chaque coup subi au contact riposte contre l’attaquant. Prix : Rempart ne réduit plus que 30 % des dégâts.' },
    ],
  ],
  pretre: [
    [
      { id: 'egideDurable', name: 'Égide durable', ability: 'egide', desc: 'L’Égide dure 1 tour de plus et rend 1 Mana pour 6 dégâts absorbés. Prix : bouclier −20 %.' },
      { id: 'ferveur', name: 'Ferveur', ability: 'sentence', desc: 'Sentence rend 5 Mana. Prix : l’Égide ne rend plus de Mana.' },
    ],
    [
      { id: 'fletrissureContagieuse', name: 'Flétrissure contagieuse', ability: 'fletrissure', desc: 'Flétrissure affaiblit aussi les ennemis adjacents à la cible. Prix : coûte 16 Mana au lieu de 8.' },
      { id: 'gracePrompte', name: 'Grâce prompte', ability: 'grace', desc: 'Grâce différée devient une action Normale au lieu de Lourde. Prix : soin −25 %.' },
    ],
    [
      { id: 'rempartFoi', name: 'Rempart de foi', ability: 'egide', desc: 'L’Égide se cumule jusqu’à 100 % des PV de l’allié (au lieu de 60 %). Prix : coûte 25 Mana au lieu de 15.' },
      { id: 'sanctuaireApaisant', name: 'Sanctuaire apaisant', ability: 'sanctuaire', desc: 'Les alliés dans le Sanctuaire sont soignés au début de leur tour. Prix : réduction des dégâts 20 % au lieu de 40 %.' },
    ],
  ],
  voleur: [
    [
      { id: 'opportuniste', name: 'Opportuniste', ability: 'frappe', desc: 'De flanc, les coups de construction donnent 3 points de combo. Prix : hors flanc, ils infligent −25 % de dégâts.' },
      { id: 'patience', name: 'Patience', ability: 'execution', desc: 'Points de combo maximum : 7. Prix : les coups de construction donnent toujours 1 point, même de flanc.' },
    ],
    [
      { id: 'ruseAveuglante', name: 'Ruse aveuglante', ability: 'ruse', desc: 'Ruse applique aussi Affaibli. Prix : recharge 3 tours au lieu de 2.' },
      { id: 'pasOmbre', name: 'Pas de l’ombre', ability: 'glissement', desc: 'Glissement se recharge en 2 tours et donne Esquive (la prochaine attaque au corps à corps est évitée). Prix : devient une action Normale.' },
    ],
    [
      { id: 'assassinat', name: 'Assassinat', ability: 'execution', desc: 'À 5 points de combo ou plus, Exécution inflige +40 % et +25 de Rupture. Prix : exige 5 points de combo.' },
      { id: 'executionChaine', name: 'Exécution en chaîne', ability: 'execution', desc: 'Si Exécution tue la cible : +2 points de combo et un déplacement supplémentaire. Prix : Exécution −15 %.' },
    ],
  ],
  mage: [
    [
      { id: 'ancrage', name: 'Ancrage', ability: 'tempete', desc: 'Concentration maximale : 7. Prix : chaque déplacement fait perdre 2 Concentration.' },
      { id: 'espritVif', name: 'Esprit vif', ability: 'transfert', desc: 'La Concentration monte même après un déplacement d’1 case, et Transfert donne +1. Prix : Concentration maximale 4.' },
    ],
    [
      { id: 'dissipationAffutee', name: 'Dissipation affûtée', ability: 'dissipation', desc: 'Dissipation se recharge en 2 tours au lieu de 4. Prix : coûte 1 Concentration.' },
      { id: 'carapacePartagee', name: 'Carapace partagée', ability: 'carapace', desc: 'Carapace de glace protège aussi un allié attaqué à 3 cases ou moins. Prix : bouclier −30 %.' },
    ],
    [
      { id: 'coeurGlace', name: 'Cœur de glace', ability: 'eclat', desc: 'Éclat de glace inflige +50 % sur une cible Gelée ou un boss. Prix : plus d’éclats autour de la cible.' },
      { id: 'tempeteInstantanee', name: 'Tempête instantanée', ability: 'tempete', desc: 'Tempête de grêle sans incantation. Prix : coûte 4 Concentration.' },
    ],
  ],
  chaman: [
    [
      { id: 'totemsDurables', name: 'Totems durables', ability: 'totemSoin', desc: 'Les totems durent 4 tours au lieu de 3. Prix : recharge des totems +1 tour.' },
      { id: 'refluxCharge', name: 'Reflux chargé', ability: 'reflux', desc: 'Reflux donne +2 Flux. Prix : le totem éclaté ne pulse plus qu’une fois.' },
    ],
    [
      { id: 'entraveProfonde', name: 'Entrave profonde', ability: 'totemEntrave', desc: 'Le Totem d’entrave agit à 2 cases. Prix : recharge 5 tours au lieu de 4.' },
      { id: 'totemPierre', name: 'Totem de pierre', ability: 'totemSoin', desc: 'Les alliés à 1 case du Totem guérisseur subissent −15 % de dégâts. Prix : ses soins −30 %.' },
    ],
    [
      { id: 'vagueFocalisee', name: 'Vague focalisée', ability: 'vagueSoins', desc: 'Vague de soins +40 % sur un allié sous 50 % de PV. Prix : Chaîne de soins coûte 4 Flux.' },
      { id: 'grandeMaree', name: 'Grande marée', ability: 'chaineSoins', desc: 'Chaîne de soins rebondit 5 fois et ne perd que 10 % par rebond. Prix : Vague de soins −20 %.' },
    ],
  ],
  druide: [
    [
      { id: 'croissanceRapide', name: 'Croissance rapide', ability: 'bourgeon', desc: 'La Régénération dure 2 tours : elle fleurit plus souvent. Prix : soin total −33 %.' },
      { id: 'eclosionFertile', name: 'Éclosion fertile', ability: 'eclosion', desc: 'L’Éclosion compte comme une floraison (+1 Sève, et la Régénération du Bourgeon saute). Prix : coûte 3 Sève.' },
    ],
    [
      { id: 'roncesEtouffantes', name: 'Ronces étouffantes', ability: 'ronces', desc: 'Les Ronces durent 3 tours et interrompent l’ennemi qui y commence une incantation. Prix : recharge 4 tours.' },
      { id: 'ecorceFer', name: 'Écorce de fer', ability: 'peauEcorce', desc: 'Peau d’écorce réduit les dégâts de 50 %. Prix : recharge 4 tours.' },
    ],
    [
      { id: 'floraisonConcentree', name: 'Floraison concentrée', ability: 'bourgeon', desc: 'La floraison ne saute plus mais re-soigne la cible (2 soins de Régénération). Prix : plus de propagation.' },
      { id: 'semis', name: 'Semis', ability: 'bourgeon', desc: 'La floraison saute sur 2 alliés adjacents. Prix : Régénération −20 %.' },
    ],
  ],
  paladin: [
    [
      { id: 'communion', name: 'Communion', ability: 'rayonnement', desc: 'Jusqu’à 3 Zèle par tour grâce aux alliés de l’aura. Prix : l’aura ne couvre plus qu’un carré de 3×3 (1 case autour de vous).' },
      { id: 'zeleCombatif', name: 'Zèle combatif', ability: 'marteauBeni', desc: 'Marteau béni donne +1 Zèle sur un ennemi Provoqué. Prix : 1 seul Zèle par tour grâce aux alliés.' },
    ],
    [
      { id: 'bouclierEtourdissant', name: 'Bouclier étourdissant', ability: 'bouclierLance', desc: 'Bouclier lancé interrompt sa première cible (+40 de Rupture sur un boss). Prix : recharge 3 tours.' },
      { id: 'sacrificeAbsolu', name: 'Sacrifice absolu', ability: 'sacrifice', desc: 'Sacrifice : vous encaissez 100 % du coup à la place de l’allié. Prix : recharge 5 tours.' },
    ],
    [
      { id: 'jugement', name: 'Jugement', ability: 'marteauBeni', desc: 'Marteau béni inflige +50 % et +20 de Rupture sur un ennemi Provoqué. Prix : il ne soigne plus que 15 % des dégâts.' },
      { id: 'solRadieux', name: 'Sol radieux', ability: 'solSacre', desc: 'Le Sol sacré couvre toute votre aura et soigne les alliés qui y commencent leur tour. Prix : dégâts du Sol −30 %.' },
    ],
  ],
  chasseur: [
    [
      { id: 'rythmeEffrene', name: 'Rythme effréné', ability: 'assautSauvage', desc: 'Chaque changement de portée donne +2 Traque. Prix : deux attaques de suite à la même portée remettent la Traque à 0.' },
      { id: 'harponBarbele', name: 'Harpon barbelé', ability: 'harpon', desc: 'Harpon donne +1 Traque et applique Saignement. Prix : recharge 4 tours au lieu de 3.' },
    ],
    [
      { id: 'piegeFilet', name: 'Piège en filet', ability: 'piegeGlace', desc: 'Le Piège de glace ralentit aussi les ennemis adjacents. Prix : un seul piège en jeu.' },
      { id: 'fauveGardien', name: 'Fauve gardien', ability: 'ordreGarde', desc: 'Le Fauve, au contact de l’allié qu’il garde, encaisse 50 % des dégâts qu’il subit. Prix : dégâts du Fauve −30 %.' },
    ],
    [
      { id: 'miseAMort', name: 'Mise à mort', ability: 'assautSauvage', desc: 'Assaut sauvage ×2 (au lieu de ×1,5) sur une cible qui saigne, et +25 de Rupture. Prix : coûte 4 Traque.' },
      { id: 'tourbillon', name: 'Tourbillon de hachettes', ability: 'assautSauvage', desc: 'Assaut sauvage frappe tous les ennemis adjacents. Prix : −30 % de dégâts par cible et plus de bonus sur Saignement.' },
    ],
  ],
};

/** Ressource maximale imposée par un talent. */
export const RESOURCE_MAX: Record<string, number> = { colereContenue: 7, sangChaud: 3, patience: 7, ancrage: 7, espritVif: 4 };

export const TALENT_BY_ID: Record<string, TalentDef> = Object.fromEntries(
  Object.values(TALENTS).flat(2).map(t => [t.id, t]),
);

/** Choix par défaut : la première option de chaque rang. */
export const defaultTalents = (kind: string): string[] => (TALENTS[kind] ?? []).map(r => r[0].id);
