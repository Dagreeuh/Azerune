# Game Design Document — Tactical RPG (titre provisoire)

> Document vivant. Rien n'est définitif.
> Légende : ✅ validé · 🟡 proposé, à valider · ❓ ouvert

## 1. Vision

- ✅ Tactical RPG au tour par tour, pixel art, PC d'abord.
- ✅ Univers **original**, inspiré des archétypes et mécaniques de MMORPG fantasy (aucun nom, lore ou visuel repris d'une licence existante).
- ✅ Nouveau projet, développé de zéro.
- ✅ Jeu « entre potes » : pas de monétisation agressive, option de pourboire (tips) pour soutenir le jeu.
- Philosophie : facile à comprendre, difficile à maîtriser ; profondeur plutôt que quantité ; chaque spé viable.

## 2. Joueur et équipe

- ✅ Chaque joueur possède **un seul champion principal**.
- ✅ L'équipe est complétée par des **champions d'autres joueurs** (copie figée : équipement et talents au moment du recrutement) ou par des **bots**.
- ✅ Le joueur **contrôle tous les champions** de son équipe (multijoueur asynchrone).
- ✅ Les bots s'achètent avec la **monnaie du jeu** uniquement.
- ✅ Le jeu doit rester **entièrement jouable avec des bots** (petit groupe d'amis = population limitée).
- 🟡 Le propriétaire d'un champion recruté reçoit une récompense.
- 🟡 Taille d'escouade : **4** en donjon et Mythique+, **6** en raid.
- 🟡 Compositions conseillées selon le mode de jeu (pas imposées).
- ✅ Le champion principal peut **changer de spé hors combat** (même classe).
- ❓ Puissance des bots par rapport aux champions de joueurs.

## 3. Combat

- ✅ **Initiative individuelle**, frise d'initiative visible.
- ✅ Chaque action a un **coût en temps** (action lourde = prochain tour plus tard).
- ✅ Vitesse/Hâte avec rendements décroissants et plafond.
- ✅ Noyau tactique : **incantations ennemies télégraphiées + interruptions** et **états marqueurs (préparation → conclusion)** entre classes.
- ✅ À prototyper : jauge d'**Élan** d'équipe alimentée par les bonnes décisions.
- ✅ Grille **carrée**.
- ✅ Flanc par position (bonus si un allié est à l'opposé de la cible), sans orientation.
- ✅ Économie d'actions : **déplacement + 1 action + 1 réaction** par tour.
- ✅ Réactions **armées à l'avance** : en fin de tour, le joueur prépare une réaction avec sa condition ; elle se déclenche automatiquement.
- ✅ Ressources : **temps de recharge** pour tous + **une ressource signature par classe** (une seule ressource, une seule façon de la générer).
- ✅ Menace : **zone de contrôle** du tank (pénalité si un ennemi au contact frappe ailleurs ou s'éloigne) + **intentions ennemies visibles** (cible affichée, détournable par provocation/interposition).
- ✅ Hasard : **aucun coup raté** ; **critiques sous conditions tactiques** (cible exposée, flanc, état consommé) ; la stat Critique augmente leur puissance ou ajoute une petite chance hors conditions.
- ✅ Mort : **à terre 2 tours**, relevable par un allié adjacent (coûte son action), sinon KO ; résurrection en combat limitée.
- ❓ Ligne de vue, terrain.

## 4. Classes et spécialisations

- ✅ Archétypes de rôles tank / soigneur / DPS, spés à forte identité.
- 🟡 Démarrer avec un noyau de **4 à 6 spés** profondes avant d'élargir.
- ❓ Liste des classes, ressource signature de chacune, personnalisation (talents).

## 5. Itemisation

- ✅ Statistiques principales et secondaires, raretés, builds multiples par spé.
- 🟡 Traduire chaque stat secondaire en effet tactique concret.
- ❓ Mise à l'échelle de la puissance des champions recrutés selon le contenu.

## 6. Races

- ❓ Impact sur le gameplay (à étudier, sans déséquilibre).

## 7. Contenu

- ✅ Fin de jeu : **raids** et **donjons Mythique+** (difficulté croissante, affixes).
- ✅ Mythique+ : le chrono devient une **limite de tours** sur tout le donjon ; une mort coûte des tours.
- ❓ Campagne / progression avant la fin de jeu.

## 8. Direction artistique

- ✅ Pixel art cohérent, lisibilité tactique prioritaire, effets valorisant les combos.

## 9. Technique

- 🟡 Moteur de combat **déterministe** (hasard à graine), séparé du rendu : rejouabilité, tests d'équilibrage automatisés, vérification éventuelle par serveur.
- 🟡 Backend léger pour partager les champions (le risque de triche entre amis est faible).
- ❓ Moteur / langage, hébergement, plateforme de distribution (pourboire).
