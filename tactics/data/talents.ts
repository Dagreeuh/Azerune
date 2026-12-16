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
};

/** Ressource maximale imposée par un talent. */
export const RESOURCE_MAX: Record<string, number> = { colereContenue: 7, sangChaud: 3, patience: 7, ancrage: 7, espritVif: 4 };

export const TALENT_BY_ID: Record<string, TalentDef> = Object.fromEntries(
  Object.values(TALENTS).flat(2).map(t => [t.id, t]),
);

/** Choix par défaut : la première option de chaque rang. */
export const defaultTalents = (kind: string): string[] => (TALENTS[kind] ?? []).map(r => r[0].id);
