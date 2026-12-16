import type { StatusId } from '../engine/types';

export const STATUS_INFO: Record<StatusId, { name: string; desc: string; color: string; good: boolean }> = {
  expose: { name: 'Exposé', desc: 'Le prochain coup subi est critique.', color: '#ff5d5d', good: false },
  ralenti: { name: 'Ralenti', desc: 'Déplacement −2. Ralenti à nouveau : Gelé.', color: '#8fd3ff', good: false },
  gele: { name: 'Gelé', desc: 'Immobilisé, ne peut pas réagir.', color: '#d6f4ff', good: false },
  saignement: { name: 'Saignement', desc: 'Dégâts au début de chaque tour (cumul ×3).', color: '#c2263b', good: false },
  provoque: { name: 'Provoqué', desc: 'Doit cibler celui qui l’a provoqué.', color: '#ffb347', good: false },
  affaibli: { name: 'Affaibli', desc: 'Inflige −30 % de dégâts.', color: '#a78bfa', good: false },
  protege: { name: 'Protégé', desc: 'Un bouclier absorbe les dégâts. Ceux du Prêtre lui rendent de la Mana.', color: '#ffe680', good: true },
  rempart: { name: 'Rempart', desc: '−50 % de dégâts subis (−30 % avec Rempart vengeur), zone de contrôle élargie.', color: '#9ad0ff', good: true },
  garde: { name: 'Gardé', desc: 'Le Guerrier prend les coups à sa place.', color: '#9ad0ff', good: true },
  grace: { name: 'Grâce différée', desc: 'Sera soigné au début de son prochain tour.', color: '#fff2b3', good: true },
  vulnerable: { name: 'Vulnérable', desc: '+50 % de dégâts subis (Rupture).', color: '#ff3df0', good: false },
  esquive: { name: 'Esquive', desc: 'Évite la prochaine attaque au corps à corps.', color: '#c4a5ff', good: true },
  exalte: { name: 'Exalté', desc: '+15 % de puissance par cumul (affixe Exaltation).', color: '#ff9f1c', good: true },
  veille: { name: 'Veillé', desc: 'Le Fauve du Chasseur reste auprès de cet allié et attaque ses agresseurs.', color: '#a3e635', good: true },
  regen: { name: 'Régénération', desc: 'Soin au début de chaque tour. Arrivée à terme : floraison (+1 Sève au Druide).', color: '#86efac', good: true },
  ecorce: { name: 'Peau d’écorce', desc: 'Le prochain coup subi est réduit.', color: '#a3794f', good: true },
  chaine: { name: 'Chaîne brûlante', desc: 'Les dégâts de l’incantation sont répartis entre les héros à 1 case (diagonales comprises) : regroupez-vous !', color: '#f97316', good: false },
  isolement: { name: 'Marque d’isolement', desc: 'À la fin de son tour, brûle les alliés à 2 cases ou moins : écartez-vous !', color: '#ef4444', good: false },
  attise: { name: 'Attisée', desc: '+15 % de dégâts par cumul tant qu’un Soufflet est debout.', color: '#fb923c', good: true },
  enrage: { name: 'Rage', desc: '+50 % de dégâts infligés.', color: '#ff2a00', good: true },
};
