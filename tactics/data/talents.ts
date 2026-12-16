// Talents : 3 rangs de 2 choix par spé. Chaque talent modifie une capacité existante.

export interface TalentDef {
  id: string;
  name: string;
  desc: string;
  ability: string;   // capacité ou réaction modifiée (affichée dans son info-bulle)
}

type Rank = [TalentDef, TalentDef];

export const TALENTS: Record<string, Rank[]> = {
  guerrier: [
    [
      { id: 'heurtSonnant', name: 'Heurt sonnant', ability: 'heurt', desc: 'Heurt de bouclier recule la cible sur la frise (+20). Sur un boss : +10 de Rupture.' },
      { id: 'briseAffute', name: 'Brise-armure affûté', ability: 'brise', desc: 'Brise-armure coûte 1 Rage au lieu de 2.' },
    ],
    [
      { id: 'bondSalvateur', name: 'Bond salvateur', ability: 'bond', desc: 'Bond protecteur se recharge en 2 tours et donne Protégé à l’allié.' },
      { id: 'defiRetentissant', name: 'Défi retentissant', ability: 'defi', desc: 'Défi provoque aussi tous les ennemis à 2 cases ou moins du Guerrier.' },
    ],
    [
      { id: 'rempartPartage', name: 'Rempart partagé', ability: 'rempart', desc: 'Pendant Rempart, les alliés adjacents au Guerrier subissent −25 % de dégâts.' },
      { id: 'rempartVengeur', name: 'Rempart vengeur', ability: 'rempart', desc: 'Pendant Rempart, chaque coup subi au contact riposte contre l’attaquant.' },
    ],
  ],
  pretre: [
    [
      { id: 'egideDurable', name: 'Égide durable', ability: 'egide', desc: 'L’Égide dure 1 tour de plus et rend 1 Mana pour 6 dégâts absorbés (au lieu de 8).' },
      { id: 'sentenceRadieuse', name: 'Sentence radieuse', ability: 'sentence', desc: 'Sentence soigne les 2 alliés les plus blessés.' },
    ],
    [
      { id: 'gracePrompte', name: 'Grâce prompte', ability: 'grace', desc: 'Grâce différée devient une action Normale au lieu de Lourde.' },
      { id: 'fletrissureContagieuse', name: 'Flétrissure contagieuse', ability: 'fletrissure', desc: 'Flétrissure affaiblit aussi les ennemis adjacents à la cible.' },
    ],
    [
      { id: 'sanctuaireApaisant', name: 'Sanctuaire apaisant', ability: 'sanctuaire', desc: 'Les alliés dans le Sanctuaire sont soignés au début de leur tour.' },
      { id: 'egideEclatante', name: 'Égide éclatante', ability: 'egide', desc: 'Quand une Égide se brise, elle inflige 50 % de ce qu’elle a absorbé aux ennemis adjacents.' },
    ],
  ],
  voleur: [
    [
      { id: 'entailleProfonde', name: 'Entaille profonde', ability: 'entaille', desc: 'Entaille pose 2 cumuls de Saignement.' },
      { id: 'opportuniste', name: 'Opportuniste', ability: 'frappe', desc: 'De flanc, Frappe vicieuse donne 3 points de combo au lieu de 2.' },
    ],
    [
      { id: 'pasOmbre', name: 'Pas de l’ombre', ability: 'glissement', desc: 'Glissement se recharge en 2 tours.' },
      { id: 'ruseAveuglante', name: 'Ruse aveuglante', ability: 'ruse', desc: 'Ruse applique aussi Affaibli.' },
    ],
    [
      { id: 'executionChaine', name: 'Exécution en chaîne', ability: 'execution', desc: 'Si Exécution tue la cible : +2 points de combo et un déplacement supplémentaire.' },
      { id: 'coupDeGrace', name: 'Coup de grâce', ability: 'execution', desc: 'Exécution est un critique garanti sur une cible sous 30 % de PV.' },
    ],
  ],
  mage: [
    [
      { id: 'concentrationProfonde', name: 'Concentration profonde', ability: 'tempete', desc: 'Concentration maximale : 7 au lieu de 5.' },
      { id: 'espritVif', name: 'Esprit vif', ability: 'transfert', desc: 'Transfert donne +1 Concentration.' },
    ],
    [
      { id: 'ondeRepoussante', name: 'Onde repoussante', ability: 'onde', desc: 'Onde glaciale repousse les ennemis d’une case (sauf les boss).' },
      { id: 'dissipationAffutee', name: 'Dissipation affûtée', ability: 'dissipation', desc: 'Dissipation se recharge en 2 tours au lieu de 4.' },
    ],
    [
      { id: 'tempeteInstantanee', name: 'Tempête instantanée', ability: 'tempete', desc: 'Tempête de grêle sans incantation, mais coûte 4 Concentration.' },
      { id: 'eclatsGivrants', name: 'Éclats givrants', ability: 'eclat', desc: 'Les éclats d’Éclat de glace appliquent Ralenti.' },
    ],
  ],
};

export const TALENT_BY_ID: Record<string, TalentDef> = Object.fromEntries(
  Object.values(TALENTS).flat(2).map(t => [t.id, t]),
);

/** Choix par défaut : la première option de chaque rang. */
export const defaultTalents = (kind: string): string[] => (TALENTS[kind] ?? []).map(r => r[0].id);
