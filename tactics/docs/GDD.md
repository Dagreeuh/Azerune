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
- ✅ Obtenir un bot : **achat définitif** de la classe (le bot rejoint le roster), puis un **petit tarif à chaque sortie** (entretien).
- ✅ Puissance des bots : **calée sur le champion principal** (même niveau d'objet, statistiques −10 %), sans équipement à gérer ; un champion d'ami reste plus fort.
- ✅ Talents des bots : **choisis par le joueur**, comme pour le champion principal.
- ✅ Monnaie : **Or**. Gains : combat Normal 30, Héroïque 50, Gardienne 80 (Normal) / 120 (Héroïque), clé Mythique+ 20 × niveau (+50 % dans les temps), revente d'un objet 5 à 40 selon la rareté.
- ✅ Prix : bot **300 Or** ; entretien **5 Or par bot et par combat**, **15 par bot et par clé**.
- ✅ Butin : **uniquement pour la classe du champion principal** ; les objets inutiles se **revendent** contre de l'Or.
- ✅ Changer de champion principal : **gratuit**, l'équipement repart du niveau de départ ; l'Or, les bots et le record Mythique+ sont conservés.
- ✅ Sauvegarde existante : on choisit son champion (il garde son équipement), les autres classes du groupe deviennent des bots offerts.
- ✅ Nouveau joueur : **3 bots offerts** au choix (groupe complet dès le départ).
- ✅ L'entretien est retiré des gains à la fin de la sortie (victoire ou défaite) ; l'Or ne descend jamais sous 0.
- ✅ « −10 % » : un bot a 90 % des PV, de la Puissance et des statistiques secondaires d'un équipement standard au niveau du champion.
- ✅ Précisé au prototypage : en changeant de champion, les objets de l'ancienne et de la nouvelle classe sont perdus ; si la nouvelle classe était un bot, l'ancien champion prend sa place parmi les bots ; pas de changement pendant une clé.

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
- ✅ **États communs** (une icône, une règle chacun ; un état consommé disparaît) :
  - **Exposé** : le prochain coup subi est critique.
  - **Ralenti → Gelé** : ralentir une cible déjà ralentie la gèle (immobile, ne peut pas réagir).
  - **Saignement** : dégâts par tour, cumulable ×3.
  - **Provoqué** : doit cibler le tank.
  - **Interrompu** : incantation annulée, recule sur la frise.
  - **Affaibli** : inflige moins de dégâts.
  - **Protégé** (allié) : bouclier absorbant ; les boucliers du Prêtre lui rendent de la Mana selon les dégâts absorbés.
  - Maximum **un contrôle fort** (Gelé ou Interrompu) actif par cible.
- ✅ **Jauge de Rupture** (boss) : les contrôles remplissent la jauge au lieu de s'appliquer ; pleine → boss **Vulnérable** 1 tour (dégâts subis augmentés, incantation annulée), puis remise à zéro.
- ✅ Terrain v1 **minimal** : obstacles (bloquent déplacement et ligne de vue) + zones dangereuses. Couvert en réserve ; pas de hauteur.

## 4. Classes et spécialisations

- ✅ Archétypes de rôles tank / soigneur / DPS, spés à forte identité.
- ✅ Démarrer avec un noyau de spés profondes avant d'élargir.
- ✅ **Spés pilotes du prototype** (noms de capacités provisoires ; temps : R rapide, N normal, L lourd) :

  **Guerrier Protection** (tank) — *Rage : +1 par coup subi.*
  - Heurt de bouclier (N) : dégâts + Affaibli.
  - Défi (R, CD 2) : Provoqué, portée 3.
  - Brise-armure (N, 2 Rage) : dégâts + Exposé.
  - Bond protecteur (R, CD 3) : saute vers un allié et le garde 1 tour.
  - Rempart (L, 3 Rage) : −50 % dégâts subis, zone de contrôle rayon 2.
  - Réactions : Interposition · Heurt interruptif (contact).

  **Prêtre de prévention** (soigneur) — *Mana : réserve de 100, récupérée selon les dégâts absorbés par ses boucliers (1 Mana pour 8 dégâts).*
  - Égide (N) : Protégé.
  - Sentence (N) : dégâts + soin de l'allié le plus blessé à portée.
  - Grâce différée (L) : gros soin au début du prochain tour de l'allié.
  - Flétrissure (N) : Affaibli.
  - Sanctuaire (L, CD long) : zone 3×3, réduction de dégâts 2 tours.
  - Réactions : Soin d'urgence (allié < 30 %) · Égide réflexe (allié ciblé par une attaque télégraphiée).

  **Voleur** (DPS mêlée) — *Points de combo (max 5) : +1 par coup de construction, +2 en flanc.*
  - Frappe vicieuse (N) : dégâts + PC.
  - Entaille (N) : Saignement + PC.
  - Exécution (N, finisher) : dégâts × PC, bonus par Saignement consommé.
  - Ruse (R, CD 2) : Exposé.
  - Glissement (R, CD 3) : téléportation dans le dos de la cible.
  - Réactions : Dérobade (esquive la prochaine attaque mêlée) · Coup sec (interruption au contact).

  **Mage Givre** (DPS distance) — *Concentration (max 5) : +1 par tour sans se déplacer.*
  - Trait de givre (N) : dégâts + Ralenti (→ Gelé).
  - Onde glaciale (N, CD 3) : Ralenti sur les ennemis adjacents.
  - Éclat de glace (N, 2 Conc.) : consomme Gelé → critique + éclats autour.
  - Tempête de grêle (L, 3 Conc., incantation 1 tour) : zone 3×3, dégâts + Ralenti 2 tours.
  - Transfert (R, CD 3) : téléportation 3 cases ; **conserve la Concentration** (sans en gagner ce tour).
  - Réactions : Dissipation (interruption à distance, CD long) · Carapace de glace.

- ✅ **Nouvelles classes** (pour le raid à 6 : 3 soigneurs et 3 attaquants au choix) : **Chaman** (soigneur), **Druide** (soigneur), **Chasseur** (DPS distance).

  **Chaman des Marées** (soigneur) — *Flux (max 5) : +1 à chaque pulsation de totem.*
  - Totems : 1 case, bloquent le passage, 3 tours, 2 au maximum (un de chaque type) ; l'IA ne les cible pas, les attaques de zone peuvent les détruire. Ils **pulsent** au début de chaque tour du Chaman (une animation groupée).
  - Vague de soins (N) : soin moyen, portée 4.
  - Totem guérisseur (N, CD 3) : posé à 3 cases ou moins ; pulsation = petit soin des alliés à 1 case.
  - Totem d'entrave (N, CD 4) : pulsation = Ralenti aux ennemis à 1 case (→ Gelé avec le Mage).
  - Horion (N) : dégâts portée 4 ; les totems à 2 cases ou moins de la cible pulsent tout de suite.
  - Chaîne de soins (L, 3 Flux) : rebondit sur jusqu'à 3 autres alliés à 2 cases ou moins, −15 % par rebond.
  - Reflux (R, CD 3) : fait éclater un totem (2 pulsations immédiates).
  - Réactions : Totem salvateur (allié < 30 % → totem guérisseur à côté, CD long) · Cisaille (interruption portée 3, CD 3).
  - Maîtrise : puissance des pulsations.
  - ✅ Règles précisées au prototypage : armure de **mailles** ; totems à 40 % des PV du Chaman ; « à 1 case » compte les diagonales (carré 3×3) ; Totem salvateur sans pulsation immédiate ; une pulsation d'entrave sur le boss donne +20 de Rupture au lieu du Ralenti.

  **Chasseur de Survie** (DPS hybride distance/mêlée, armure de **mailles**, nouveau type entre cuir et plaque) — *Traque (max 5) : +1 chaque fois que son attaque change de portée (tir ↔ mêlée).*
  - Compagnon **Fauve** : pion à part (≈ 40 % des PV du Chasseur), agit juste après lui sur la dernière cible frappée ; ordre « Garder » un allié ; tombé, il revient après 3 tours ; son attaque compte pour le changement de portée.
  - Tir visé (N) : dégâts à distance, portée 5.
  - Taillade (N) : mêlée, dégâts + Saignement.
  - Harpon (R, CD 3) : petits dégâts à distance et se projette au contact (portée 4).
  - Piège de glace (N, CD 3) : posé à 4 cases ou moins, invisible ; le premier ennemi dessus est Gelé (Rupture sur le boss) ; 2 pièges au maximum, 4 tours.
  - Assaut sauvage (L, 3 Traque) : gros coup en mêlée, ×1,5 si la cible saigne.
  - Réactions : Bond arrière (frappé en mêlée → recule de 2 cases, l'attaquant est Ralenti) · Tir de couverture (ennemi arrivant au contact d'un allié → Tir visé gratuit −50 %).
  - Maîtrise : dégâts de la première attaque après un changement de portée.
  - ✅ Règles précisées au prototypage : la morsure du Fauve donne +1 Traque si le Chasseur a **tiré** pendant ce tour (elle ne compte pas dans la suite des portées du Chasseur, sinon un Chasseur qui ne fait que tirer gagnerait 2 Traque par tour). L'IA ennemie ne cible pas le Fauve en priorité ; les attaques de zone le touchent. « Garder » est un ordre gratuit (touche 7).

  **Druide du Renouveau** (soigneur, cuir) — *Sève (max 5) : +1 à chaque floraison.*
  - Nouvel état allié **Régénération** : soin par tour pendant 3 tours ; arrivée à terme sans être consommée → **floraison**.
  - Bourgeon (N) : Régénération, portée 4 ; à la floraison, saute une fois sur l'allié adjacent le plus blessé.
  - Sève vive (N) : soin direct moyen, ×1,5 si la cible a une Régénération.
  - Ronces (N, CD 3) : zone 3×3 portée 4, 2 tours ; un ennemi qui y entre ou y commence son tour est Ralenti et subit de petits dégâts.
  - Éclosion (R, 2 Sève) : consomme la Régénération d'un allié → soin immédiat du reste +20 %.
  - Bosquet (L, 4 Sève, CD long) : Régénération sur les alliés à 2 cases ou moins d'une case.
  - Réactions : Peau d'écorce (allié à portée attaqué → −30 % sur ce coup, CD 3) · Renaissance (relève à distance, portée 4, une fois par combat).
  - Maîtrise : Régénérations plus fortes sur les alliés sous 50 %.
  - ✅ Règles précisées au prototypage : la Régénération soigne au début du tour du porteur et fleurit juste après son dernier soin ; « adjacent » compte les diagonales, comme pour les totems ; la Régénération qui a sauté fleurit (+1 Sève) sans sauter de nouveau ; Floraison concentrée = 2 soins de Régénération, seulement pour le Bourgeon ; Bosquet : losange à 2 cases (distance comme la Chaîne de soins), sans propagation ; Ronces : un ennemi qui entre dans la zone n'est touché qu'une fois par déplacement, et sur le boss le Ralenti donne +20 de Rupture ; Ronces étouffantes interrompent un ennemi qui **commence** une incantation dans la zone (boss : +40 de Rupture) ; Peau d'écorce protège aussi le Druide ; Renaissance relève l'allié dès qu'il tombe et ne compte pas comme une mise à terre en Mythique+ ; les soins du Druide ne visent ni le Fauve ni les totems.

- ✅ **Paladin Gardien** (2ᵉ tank, soutien par auras, plaque) — *Zèle (max 5) : au début de son tour, +1 par allié dans son aura, 2 au maximum par tour.*
  - Auras (une active, carré 5×5 centré sur le Paladin, lui compris) : **Rempart** −10 % de dégâts subis ; **Ardeur** +10 % de dégâts et de soins. Changer d'aura : ordre gratuit, une fois par tour.
  - Marteau béni (N) : dégâts au contact, le Paladin se soigne de 30 % des dégâts.
  - Bouclier lancé (N, CD 2, portée 4) : dégâts + Provoqué, rebondit sur un 2ᵉ ennemi à 2 cases ou moins (Provoqué aussi).
  - Sol sacré (N, CD 3) : zone 3×3 autour du Paladin, 2 tours ; dégâts aux ennemis qui y commencent leur tour.
  - Serment de garde (R, 3 Zèle) : Protégé sur les alliés de l'aura.
  - Rayonnement (L, 5 Zèle) : 2 tours, effet d'aura ×2, rayon 3, Paladin −30 % de dégâts subis.
  - Réactions : Sacrifice (allié de l'aura visé par une attaque télégraphiée → le Paladin encaisse 50 %, CD 3) · Coup de pommeau (interruption au contact).
  - Maîtrise : puissance des auras. Case de départ : celle du Guerrier, ou voisine si les deux tanks sont là.
  - ✅ Règles précisées à l'implémentation : le Bouclier rebondit à 60 % des dégâts, de préférence sur un ennemi pas encore Provoqué ; deux auras de Paladin ne se cumulent pas (la plus forte compte) ; les auras touchent le Fauve mais pas les totems ; Ardeur augmente les soins mais pas les boucliers ; Sol sacré reste où il a été posé ; l'aura choisie est gardée après une mise à terre ; Serment de garde = bouclier de 50 % de la Puissance (× Maîtrise), 2 tours ; Sacrifice se déclenche une fois, sur le premier coup télégraphié ; avec deux tanks, le Paladin part de la case voisine du Guerrier .
  - Chiffres non validés réglés au simulateur : 460 PV de base (Guerrier 400 : le Paladin n'a pas d'Affaibli permanent comme le Heurt, −30 % sur le boss, donc plus de PV pour compenser). Simulateur : donjons Normal 40/40 ; Gardienne Héroïque avec le Paladin en champion, talents « aaa » 9/10 comme le Guerrier, mais « bbb » 6/10 : sans Bouclier étourdissant ni Jugement, le Paladin n'apporte plus de Rupture et l'Éruption passe (prix assumé de la voie B).

- ✅ Talents des nouvelles classes (gain · *prix*) :

  | Spé | Rang 1 | Rang 2 | Rang 3 |
  |---|---|---|---|
  | Chaman | Totems durables : 4 tours · *recharge des totems +1* / Reflux chargé : Reflux +2 Flux · *1 seule pulsation* | Entrave profonde : rayon 2 · *recharge 5* / Totem de pierre : −15 % de dégâts à 1 case · *soins des pulsations −30 %* | Vague focalisée : +40 % sous 50 % PV · *Chaîne de soins 4 Flux* / Grande marée : 5 rebonds, −10 % · *Vague de soins −20 %* |
  | Chasseur | Rythme effréné : +2 Traque par changement · *même portée deux fois → Traque à 0* / Harpon barbelé : +1 Traque et Saignement · *recharge 4* | Piège en filet : Ralentit les adjacents · *1 seul piège* / Fauve gardien : encaisse 50 % pour l'allié gardé · *dégâts du Fauve −30 %* | Mise à mort : ×2 sur cible qui saigne, +25 Rupture · *4 Traque* / Tourbillon : tous les adjacents · *−30 %, plus de bonus de Saignement* |
  | Paladin | Communion : jusqu'à 3 Zèle par tour · *aura 3×3* (Rayonnement l'agrandit d'1 case) / Zèle combatif : +1 Zèle si Marteau béni frappe un Provoqué · *1 seul Zèle par tour venant des alliés* | Bouclier étourdissant : interrompt sa 1ʳᵉ cible (+40 Rupture sur un boss) · *recharge 3* / Sacrifice absolu : encaisse 100 % · *recharge 5* | Jugement : Marteau béni +50 % et +20 Rupture sur un Provoqué · *soin 15 %* / Sol radieux : Sol couvre toute l'aura et soigne les alliés qui y commencent leur tour · *dégâts du Sol −30 %* |
  | Druide | Croissance rapide : Régénération 2 tours · *soin total −33 %* / Éclosion fertile : compte comme floraison · *3 Sève* | Ronces étouffantes : 3 tours, interrompent · *recharge 4* / Écorce de fer : −50 % · *recharge 4* | Floraison concentrée : re-soin ×2 · *plus de propagation* / Semis : saute sur 2 alliés · *Régénération −20 %* |

- ✅ **Composition du groupe** : 4 héros choisis dans le menu parmi les classes disponibles ; les cases de départ suivent la classe, sinon le rôle (le Chasseur prend celle du Voleur).
- ✅ Personnalisation : **talents qui modifient les capacités** (barre de capacités fixe par spé).
- ✅ Structure : **3 rangs de 2 choix** par spé ; modifiables hors combat ; tous ouverts dans le prototype (déblocage par niveau plus tard).
- ✅ Principe des choix (approche C) : **chaque talent a un gain et un prix**, et chaque rang oppose deux situations, pour que le bon choix dépende du combat :
  - Rang 1 — **ressource** : deux façons de gérer la ressource signature.
  - Rang 2 — **utilité** : contrôle (A) ou protection/survie (B).
  - Rang 3 — **puissance** : cible unique/boss (A) ou groupe (B).
- ✅ Talents des spés pilotes (gain · *prix*) :

  | Spé | Rang 1 | Rang 2 | Rang 3 |
  |---|---|---|---|
  | Guerrier | Colère contenue : Rage max 7 · *Rage seulement sur les coups au corps à corps* / Sang chaud : Heurt +1 Rage · *Rage max 3* | Défi retentissant : provoque aussi à 2 cases · *recharge 4* / Bond salvateur : + Protégé · *action Normale* | Brise-crâne : +60 % et +20 Rupture · *3 Rage* / Rempart vengeur : riposte au contact · *Rempart −30 % seulement* |
  | Prêtre | Égide durable : +1 tour, 1 Mana / 6 dégâts · *bouclier −20 %* / Ferveur : Sentence +5 Mana · *l'Égide ne rend plus de Mana* | Flétrissure contagieuse : ennemis adjacents · *16 Mana* / Grâce prompte : action Normale · *soin −25 %* | Rempart de foi : Égide jusqu'à 100 % des PV · *25 Mana* / Sanctuaire apaisant : soin par tour · *réduction 20 %* |
  | Voleur | Opportuniste : flanc +3 PC · *hors flanc −25 % de dégâts* / Patience : PC max 7 · *toujours 1 PC par coup* | Ruse aveuglante : + Affaibli · *recharge 3* / Pas de l'ombre : Glissement recharge 2 + Esquive · *action Normale* | Assassinat : à 5 PC, +40 % et +25 Rupture · *exige 5 PC* / Exécution en chaîne : si mort, +2 PC et un déplacement · *−15 %* |
  | Mage | Ancrage : Concentration max 7 · *−2 par déplacement* / Esprit vif : gain malgré 1 case de déplacement, Transfert +1 · *max 4* | Dissipation affûtée : recharge 2 · *1 Concentration* / Carapace partagée : protège un allié à 3 cases · *bouclier −30 %* | Cœur de glace : Éclat +50 % sur Gelé ou boss · *plus d'éclats* / Tempête instantanée : sans incantation · *4 Concentration* |
- 🟡 Chiffres des talents à ajuster après retours de jeu (le simulateur juge mal les talents : ses choix changent plus que la puissance réelle).
- ✅ Nommage : noms génériques de fantasy conservés (guerrier, mage, prêtre, voleur, chasseur, paladin, druide, chaman) ; les classes à identité propre à une licence seront **réinventées** (nom et concept).
- ❓ Liste complète des classes, arbres de talents.

## 5. Itemisation

- ✅ Statistiques principales et secondaires, raretés, builds multiples par spé.
- ✅ Stats principales : **Puissance** (unique) + **Endurance**. Le même équipement sert à toutes les spés.
- ✅ Stats secondaires :
  - **Critique** : puissance des critiques conditionnels + petite chance hors conditions.
  - **Hâte** : réduit le coût en temps des actions (rendements décroissants).
  - **Maîtrise** : amplifie la mécanique signature de la spé (change avec la spé).
  - **Polyvalence** : + dégâts/soins, − dégâts subis.
- ✅ **Armure** issue du type de pièce.
- ✅ **Niveau d'objet** : mesure unique de puissance ; sert à ramener la puissance des recrues au niveau du contenu.
- ✅ Raretés : Commun / Inhabituel / Rare (stats) · Épique (stats + parfois un effet tactique) · Légendaire (modifie une capacité).
- ✅ Prototype : 3 emplacements (arme, armure, bijou).
- ✅ Prototype : **équipement de départ** (niveau 100, Commun) **+ butin à chaque victoire**, rangé dans un sac et conservé dans le navigateur.
- 🟡 Modèle des objets (chiffres réglables) :
  - Budget de stats = niveau d'objet × rareté (Commun ×1 · Inhabituel ×1,08 · Rare ×1,16 · Épique ×1,24 · Légendaire ×1,32).
  - Arme : Puissance + 2 secondaires · Armure : PV + armure du type de la classe (plaque 35 %, cuir 15 %, tissu 8 %) + 1 secondaire · Bijou : 2 secondaires.
  - Objets liés à une classe (butin personnel), répartis au hasard entre les 4 héros.
  - Butin : Avant-poste 1 objet (niv. 103 Normal / 108 Héroïque) ; Gardienne 2 objets (niv. 108 / 115).
  - Effets épiques (60 % des épiques) : Braise vorace (arme : critiques → Saignement), Cœur de braise (armure : bouclier la 1ʳᵉ fois sous 30 % PV), Sceau de l'élan (bijou : combos +5 Élan).
  - Légendaires (Gardienne Héroïque seulement : la 1ʳᵉ victoire en garantit un, puis 15 %) : Cor du dernier rempart (Rempart provoque à 2 cases), Psautier de l'aube (Égide protège aussi les alliés adjacents à 50 %), Croc du silence (Exécution à 5 PC réinitialise Glissement), Cœur de l'hiver (Trait de givre rebondit sur un 2ᵉ ennemi), Croc de la meute (Assaut sauvage fait aussi mordre le Fauve, qui bondit au contact de la cible), Conque des abysses (Reflux ne détruit plus le totem : il pulse et sa durée repart à zéro), Graine d'épine (à la floraison, les ennemis adjacents à l'allié sont Ralentis), Étendard de l'aube (Paladin : quand il change d'aura, l'ancienne reste active jusqu'au début de son prochain tour, Rempart et Ardeur jouent ensemble).

## 6. Races

- ❓ Impact sur le gameplay (à étudier, sans déséquilibre).

## 7. Contenu

- ✅ Fin de jeu : **raids** et **donjons Mythique+** (difficulté croissante, affixes).
- ✅ Raid : **3 boss à la suite** sans ennemis entre eux ; on repart en pleine forme avant chaque boss ; un échec fait recommencer le boss en cours, sans limite de tours.
- ✅ Groupe de raid : 6 héros ; tant qu'on n'a pas 5 bots, les places manquantes sont tenues par des **renforts temporaires à −20 %**.
- ✅ Mécaniques de groupe retenues : **placement** (marques à partager ou à isoler), **groupe scindé** (add à tuer de l'autre côté de l'arène), **pression de soin** (dégâts de groupe). Pas de relais de tanks (un seul tank pour l'instant).
- ✅ Premier raid : **Cœur du Brasier** (sanctuaire du culte du feu), difficulté **Normal** seulement (Héroïque plus tard).
  - **Le Geôlier écarlate** (placement) : Chaîne brûlante (dégâts répartis entre les héros à 1 case du marqué) ; Marque d'isolement (le marqué brûle ses alliés à 2 cases ou moins à la fin de son tour).
  - **La Forgeronne** (groupe scindé) : tous les 4 tours, un Soufflet apparaît de l'autre côté de l'arène ; tant qu'il vit, la Forgeronne gagne +15 % de dégâts par cumul.
  - **L'Avatar du Brasier** (pression de soin) : Pouls du Brasier (dégâts de groupe croissants) ; Effondrement à 60 % et 30 % (à casser par la Rupture) ; reprend une marque du Geôlier et le Soufflet.
  - Arène **14×12** ; objectif 20 à 25 tours de boss ; **Rage au 25ᵉ tour** du boss.
  - Récompenses : Geôlier et Forgeronne 1 objet niv. 118 et 60 Or chacun ; Avatar 2 objets niv. 121, 150 Or, 15 % de chance de légendaire (légendaires existants). Rareté comme l'Héroïque actuel. Entretien 5 Or par bot et par boss ; renforts gratuits. Pas de verrou, accès libre.
  - ✅ Écran du groupe de raid : renforts choisis librement parmi les classes absentes, étiquetés « Renfort −20 % » ; calibrage visé : un champion niv. ~115 avec ses bots gagne chaque boss 2 fois sur 3 au pilote automatique.
- ✅ Règles et nombres précisés à l'implémentation :
  - Jauge de **Rupture des boss de raid : 150** (au lieu de 100) : à 6 héros, une jauge de 100 cassait 5 fois par combat.
  - Cycles : **Geôlier** Fouet, Chaîne, Fouet, Fouet, Marque ; **Forgeronne** Marteau, Escarbilles (croix autour de la cible, 1 tour d'incantation), Marteau, Marteau ; **Avatar** Poing, Pouls, Chaîne, Poing, Pouls, Marque, et un Soufflet tous les 6 tours.
  - **Chaîne brûlante** : incantation d'1 tour annoncée, vise le héros le plus éloigné du boss et le suit ; zone 3×3 autour de lui. **Marque d'isolement** : vise le héros qui a le plus d'alliés à 2 cases ; elle brûle à la fin de son prochain tour.
  - **Soufflet** : 900 PV, immobile, hors de la frise ; il apparaît au point libre le plus éloigné du boss ; chaque tour du boss avec au moins un Soufflet debout ajoute un cumul d'Attisée (+15 %), et tous les cumuls tombent quand il n'y en a plus ; les Soufflets disparaissent à la mort du boss.
  - **Effondrement** : 2 tours d'incantation, frappe toute la salle ; une interruption ne l'annule pas (+40 de Rupture comme sur tout boss), seule la Rupture complète le casse.
  - L'entretien des bots est dû **à chaque tentative** de boss (victoire ou échec). Quitter le raid garde le butin déjà gagné.
  - Statistiques de base (Normal ×0,9 en jeu) : Geôlier 14 500 PV, puissance 420 ; Forgeronne 11 000 PV, puissance 270 ; Avatar 12 500 PV, puissance 120 (ses dégâts viennent du Pouls et de l'Effondrement).
- ✅ **Relèvements limités en raid : 3 par boss pour tout le groupe** (Relever et Renaissance compris), affichés à côté du nom du boss. Raison : sans limite, un soigneur relève aussitôt chaque héros tombé et le groupe ne peut presque plus perdre (Geôlier et Forgeronne 12/12 au simulateur, même à puissance ×4).
- ✅ Calibrage (simulateur, budget d'équipement 133 ≈ champion niv. 115 avec ses bots, 3 groupes types) : Geôlier 8/12, Forgeronne 8/12, Avatar 9/12, 23 à 26 tours de boss. Avec 2 renforts, l'Avatar tombe à 1/12 : il faut s'équiper d'abord.
  - Avec le Paladin comme seul tank : Geôlier 8/12, Forgeronne 7/12, Avatar 9/12. Avec les deux tanks (le Paladin remplace le Chasseur) : 7/12, 11/12, 12/12.
- ✅ **Difficulté au choix** : Normal / Héroïque.
- 🟡 Calibrage actuel (avec talents et équipement) : ennemis à **90 %** en Normal, **114 %** en Héroïque.
- ✅ Mythique+ : le chrono devient une **limite de tours** sur tout le donjon ; une mort coûte des tours.

### Mythique+ — Bastion des Cendres

- ✅ 3 salles à la suite : **Avant-poste**, **Forge** (couloir d'incantateurs), **Gardienne**. Entre deux salles : PV et ressources remis à neuf, talents et équipement modifiables.
- ✅ Temps : 1 tour = 100 unités de la frise ; **+3 tours** par héros à terre ; groupe vaincu → on **recommence la salle**, temps conservé **+10 tours**.
- ✅ Limite : **42 tours** (≈ 1,25 × la médiane du pilote automatique à +2).
- ✅ Clé de départ **+2** ; **+8 %** de PV et de dégâts des ennemis par niveau. Fin en moins de 80 % du temps : clé **+2** ; dans les temps : **+1** ; hors délai : **−1** (minimum +2). Abandon : −1.
- ✅ **Base de la clé : Normal (90 %)** au lieu de l'Héroïque. Raison : la Gardienne en Héroïque est déjà à la limite du pilote ; avec Garnison ou Tyran (+20 %) par-dessus, le groupe ne passait plus (0 à 2 victoires sur 10 en équipement de départ). Avec la base Normal, l'affixe compris, une clé +2 vaut à peu près l'Héroïque (90 % × 1,2 = 108 %) : 10/10 au simulateur, +4 encore faisable, puis l'équipement prend le relais.
- ✅ Affixes : à +2, **Garnison** (ennemis hors boss +20 %) ou **Tyran** (boss +20 %) en alternance ; à +4, +1 affixe tiré parmi **Exaltation** (mort d'un ennemi → +15 % de puissance aux ennemis à 3 cases ou moins, cumulable), **Braises** (mort → feu sur la case et autour, 2 tours), **Ferveur du culte** (ennemis +15 % plus souvent sur la frise) ; à +7, un 2ᵉ affixe tiré.
- ✅ Butin : **2 objets**, **+1 dans les temps**, niveau d'objet **110 + 2 × niveau**, épiques plus fréquents avec le niveau ; légendaires possibles (15 %).
- Interface : carte Mythique+ du menu (clé, affixes, record), suivi de la clé dans la colonne de droite (salle, barre des tours avec repère des 80 %, héros à terre, échecs, affixes), écrans entre les salles, d'échec et de fin ; le compteur de dégâts couvre toute la clé.
- ❓ Campagne / progression avant la fin de jeu : voir « Campagne » ci-dessous.

### Campagne

- ✅ **Chemin vers la fin de jeu** : la campagne apprend le jeu pas à pas et débloque les modes (Héroïque, Mythique+, raid) ; option « Passer la campagne » pour les joueurs expérimentés.
- ✅ **Niveaux de champion 1 à 10** : 3 capacités au départ ; les autres capacités, les réactions et les rangs de talents (ex. niveaux 4, 7, 10) se débloquent avec les niveaux ; les bots suivent le niveau du champion.
- ✅ **3 chapitres de 5 combats**, une nouveauté par combat, un boss en fin de chapitre (chapitre 1 : la Gardienne) ; fin du chapitre 1 → Héroïque, 2 → Mythique+, 3 → raid. Durée visée : 3 à 5 heures.
- ✅ **Histoire légère** : quelques lignes avant et après chaque combat, fil conducteur du culte du feu jusqu'au Cœur du Brasier ; l'histoire pourra être changée.
- ✅ **Dialogues** : boîte en bas de l'écran, portrait de celui qui parle (alliés à gauche, ennemis à droite), nom en couleur (bleu : champion, or : alliés, rouge : ennemis), l'autre portrait assombri ; texte lettre par lettre, clic pour avancer, « Passer » pour sauter la scène ; avant et après chaque combat et quelques répliques en combat. Portraits pixel art 32×32 générés en code ; celui du champion suit sa classe. Ton sobre, un peu d'humour noir.
- ✅ Le champion porte le **pseudo du compte**.
- ✅ **Synopsis** : le culte du feu du Hiérophante Cendrelame veut réveiller l'Avatar du Brasier ; la Commandante Ysolde recrute le champion. Le **groupe se forme au fil de l'histoire** (on commence à 2 ; chaque compagnon, l'un des 3 bots offerts, arrive avec une scène et introduit un rôle).
  - Chapitre 1, **Le col des Marches** (niveaux 1 → 4) : 1 Escarmouche au gué (déplacement, attaques, frise, à 2) · 2 Le poste de guet (zone de contrôle, Provocation ; le soigneur rejoint) · 3 Pluie de cendres (intentions, zones et feu ; groupe à 4) · 4 Les incantateurs (réactions, interruptions) · 5 **la Gardienne des Cendres** (Rupture ; le Hiérophante apparaît à 50 %). Fin : la Gardienne se consume, le Hiérophante emporte ses cendres vers le Bastion → **Héroïque débloqué**.
  - Chapitre 2, **Le Bastion des Cendres** (niveaux 4 → 7) : 6 Sur la piste (Nell rejoint ; Rôdeurs) · 7 Les acolytes (priorités, Affaibli) · 8 Course contre la montre (limite de tours) · 9 Le pont des braises (terrain piégé, feu qui se propage) · 10 **le Geôlier écarlate** en version à 4 héros (Chaîne brûlante, Marque d'isolement ; il s'enfuit à 30 %). Fin : le rituel a commencé → **Mythique+ débloqué**.
  - Chapitre 3, **Les Profondeurs** (niveaux 7 → 10) : 11 Les forges profondes (premier combat à 6) · 12 L'atelier de la Forgeronne (elle s'enfuit) · 13 Le dernier rempart (relèvements limités) · 14 Les fidèles (vagues, ressources) · 15 **le Hiérophante Cendrelame**, nouveau boss à phases : vaincu, il se sacrifie et l'Avatar s'éveille → **raid débloqué**, vraie fin de l'histoire.
  - À construire : 12 cartes, le boss Hiérophante, le Geôlier à 4 héros, les dialogues, les niveaux de champion ; ennemis existants réutilisés (quelques variantes).
- ✅ **Déblocages par niveau** (toutes les classes) : 1 — 3 premières capacités, Relever, ordres gratuits (Garde du Fauve, Changer d'aura) · 2 — 1ʳᵉ réaction · 3 — 4ᵉ capacité · 4 — talents rang 1 · 5 — 2ᵉ réaction · 6 — capacité ultime (L) · 7 — talents rang 2 · 8 — dernière capacité (Chaman, Paladin) ou emplacement de bijou légendaire · 9 — spé modifiable · 10 — talents rang 3.
- ✅ Les niveaux se gagnent **avec l'avancée de la campagne** (première victoire de certains combats, 9 niveaux sur 15 combats), sans expérience à farmer.
- ✅ Les niveaux **ne donnent pas de puissance** : la puissance vient de l'équipement, l'équilibrage de fin de jeu reste valable.
- ✅ « Passer la campagne » et sauvegardes existantes : champion directement au niveau 10, tous les modes débloqués ; la campagne reste jouable pour l'histoire.
- ✅ Niveaux gagnés après les combats 1, 3, 5 · 7, 9, 10 · 12, 14, 15.
- ✅ Arrivée d'un compagnon : le joueur choisit sa classe parmi celles du rôle qui arrive ; il devient l'un des 3 bots offerts.
- ✅ Récompenses : à la première victoire, Or et butin comme un combat Normal ; un combat gagné se rejoue sans récompense.
- ❓ Longévité : à améliorer après la campagne (la campagne se termine vite).
- ✅ **Étape A jouable** (système + chapitre 1) : carte Campagne du menu, choix du compagnon, dialogues et portraits, niveaux, déblocages.
  - Combats du chapitre 1 : ennemis réduits (gué ×0,75 à 2 héros, poste de guet ×0,9 à 3, puis ×0,95). Simulé (`npm run campagne`, 8 classes de champion × 6 essais, équipement de départ) : gué, poste de guet, avant-poste, incantateurs 48/48 ; Gardienne 42/48 (17 à 124 tours de moyenne selon le combat).
  - ✅ Validé : effets des légendaires actifs dès le niveau 8 pour toutes les classes ; la 1re réaction débloquée est l'interruption quand la classe en a une ; l'entretien des bots s'applique aussi en campagne ; le Paladin n'a que 5 capacités de classe (Changer d'aura est un ordre gratuit), seul le Chaman gagne une capacité au niveau 8 ; « spé modifiable » (niveau 9) attend un choix de spé qui n'existe pas encore.
- ✅ **Étape B jouable** (chapitre 2, Le Bastion des Cendres, niveaux 4 → 7) : groupe de 4 ; **Nell** présente seulement dans les dialogues ; portraits de Nell et du Geôlier.
  - 6 Sur la piste (3 rôdeurs et un pyromancien, ravin) · 7 Les acolytes (2 acolytes, brute, pyromancien ; niveau 5) · 8 **Course contre la montre** (barre de tours comme en Mythique+, limite 16 ; au-delà, défaite, nouvel essai gratuit) · 9 **Le pont des braises** (lignes de feu des braseros annoncées un tour à l'avance par des cases rouges hachurées, 60 dégâts bruts aux héros puis feu au sol un tour ; les cultistes ne craignent pas leur feu ; niveau 6) · 10 **le Geôlier écarlate** à 4 héros (version réduite du boss du raid, relèvements illimités, **s'enfuit à 30 %** de ses PV = victoire ; niveau 7, **Mythique+ débloqué**).
  - Simulé (8 classes × 6 essais, équipement de départ) : ennemis ×1,15 à ×1,3 → 48/48 sur les combats 6 à 9 (0 à 1,4 héros à terre) ; Geôlier ×0,58 → 56/64 (comme la Gardienne, 87 %). Rituel : 8,3 tours en moyenne au pilote automatique (max 12,8) pour une limite de 16.
- ✅ **Chasseur** : apparence d'elfe nocturne (oreilles longues, peau lavande, cheveux argentés, yeux pâles, cuir vert), sprite et portrait.
- ✅ Personnages : Commandante Ysolde Ferrand (chef de la garde des Marches), Maître Aubin Grisecorne (érudit, voix du tutoriel), Nell la Fouine (éclaireuse) ; en face, le Hiérophante Cendrelame (chef du culte du feu), la Gardienne des Cendres, le Geôlier écarlate et la Forgeronne.

### Prototype — ennemis (thème placeholder : culte du feu)

- ✅ **Brute** (mêlée, résistante) : coup lourd télégraphié sur une cible → teste zone de contrôle, Provocation, Interposition.
- ✅ **Pyromancien** (distance) : boule de feu incantée 1 tour ; non interrompue → gros dégâts + feu au sol 2 tours.
- ✅ **Rôdeur** (mobile) : cherche la cible la plus fragile (souvent le soigneur).
- ✅ **Acolyte** : soigne et protège les ennemis → priorisation, Affaibli, interruptions.
- ✅ IA : intention affichée (cible + action), priorités simples et prévisibles.

### Prototype — mini-boss : la Gardienne des Cendres

- ✅ Jauge de Rupture.
- ✅ **Balayage** (télégraphié) : cône frontal sur le tank.
- ✅ **Embrasement** : cases marquées qui s'enflamment au tour suivant.
- ✅ **Éruption** : incantation 2 tours touchant toute la salle, annulable **uniquement par une Rupture complète**.
- ✅ À 50 % de vie : invoque 2 Pyromanciens.
- ✅ Rage au tour X (plafond souple).

### Prototype — format

- ✅ Grille 10×10 à 12×12 ; 4 héros contre 4-6 ennemis ; combat de boss : Gardienne + 1-2 ennemis.

## 8. Direction artistique

- ✅ Pixel art cohérent, lisibilité tactique prioritaire, effets valorisant les combos.
- ✅ Contrainte : pas de production d'animations côté équipe ; l'approche visuelle doit maximiser le rendu avec des moyens limités.
- ✅ Sprites **générés par Claude** pour le prototype (16 px affichés ×3 ; 24 px pour le boss, palette restreinte libre de droits) ; sprites remplaçables sans toucher au code (pack d'un artiste envisageable plus tard).
- ✅ Rendu porté par : **animation procédurale** (respiration, élan, recul, écrasement/étirement, flash d'impact), **effets de sorts codés** (particules, lueurs, signature visuelle par état, effet amplifié sur les combos, arrêt sur image et secousse), **éclairage dynamique et ambiance**, **lisibilité** (contours par camp, cases télégraphiées pulsantes, grandes icônes d'état).

### Interface de combat

- ✅ **Compteur de dégâts** sur le côté (à la manière des compteurs de MMO, style propre au jeu) : modes Dégâts / Soins (absorptions comprises) / Subis, total, moyenne par tour, part du groupe ; clic sur un héros = détail par capacité (utilisations, moyenne, max, critiques). Récapitulatif sur l'écran de fin.

## 9. Feuille de route

1. ✅ Vocabulaire des états communs
2. ✅ Fiches des 4 spés pilotes
3. ✅ Stats et équipement minimum pour le prototype
4. ✅ Ennemis du prototype (3-4 types + 1 mini-boss)
5. ✅ Choix technique
6. ✅ Prototype : jouable (dossier `tactics/`), retours intégrés
7. ✅ Talents et équipement : jouables dans le prototype (écran Champions, butin)
8. 🟡 Mythique+ : Bastion des Cendres jouable (clé, affixes, limite de tours), en attente de retours
9. ✅ Nouvelles classes : **Chasseur de Survie** jouable (Fauve, pièges, Traque, talents, choix du groupe) ; **Chaman des Marées** jouable (totems, Flux, talents) ; **Druide du Renouveau** jouable (Régénération, floraison, Sève, Ronces, talents)
10. ✅ Champion principal et bots : jouable (choix du champion, 3 bots offerts, recrutement, Or, entretien, revente, butin réservé au champion)
11. ✅ Raid à 6 : **Cœur du Brasier** jouable (groupe de 6 avec renforts, 3 boss, relèvements limités, butin et Or)
12. 🟡 Multijoueur asynchrone : serveur, comptes, amis, fiches, classement et recrutement de champions d'amis jouables, règles validées ; en attente du déploiement sur la VM
13. ✅ **Paladin Gardien** jouable (2ᵉ tank, auras, Zèle, talents, équipement de plaque), règles validées
14. 🟡 **Campagne** : étapes A (système, dialogues, niveaux, chapitre 1) et B (chapitre 2) jouables ; étape C (chapitre 3, Hiérophante) à faire

### Périmètre du prototype ✅

- Inclus : un combat normal + le combat de la Gardienne ; les 4 spés avec équipement fixe ; tous les systèmes validés (frise, coût en temps, réactions armées, états, zone de contrôle, Rupture).
- Exclus (au départ) : talents, interface d'équipement, multijoueur, progression. Talents et équipement ajoutés à l'étape 7.

### Prototype — état actuel

- Jouable : trois combats (Avant-poste, Forge, Gardienne), le Mythique+, les 4 spés, talents et équipement.
- Équilibrage **préliminaire** réglé au simulateur (le pilote automatique gagne l'Avant-poste en perdant parfois un héros ; la Gardienne est plus exigeante). Chiffres dans `tactics/data/`.
- ✅ Règle ajoutée pendant le prototypage : la Boule de feu du Pyromancien **suit sa cible** (sinon on l'esquivait toujours gratuitement) ; on la contre en l'interrompant, en protégeant ou en s'écartant de ses alliés.

## 10. Technique

- ✅ Code du jeu dans le dossier **`tactics/`** du dépôt Azerune (dépôt dédié abandonné pour simplifier).
- ✅ Architecture : `engine/` (moteur pur, déterministe) · `data/` · `render/` (Phaser + interface HTML) · `sim/` (pilote automatique, simulateur) · `tests/`.

- ✅ **TypeScript + Phaser** (navigateur d'abord, empaquetage PC plus tard via Tauri/Electron).
- ✅ Moteur de combat **déterministe** (hasard à graine), séparé du rendu : rejouabilité, tests d'équilibrage automatisés, vérification éventuelle par serveur.
- ✅ Serveur multijoueur dans **`tactics/server/`** : Node 22 + Fastify + PostgreSQL ; le risque de triche entre amis est faible, le serveur garde la sauvegarde sans la vérifier.
- ✅ Hébergement : une **VM du travail** exposée sur Internet (accord du service informatique, VM isolée), sous-domaine de l'entreprise, HTTPS automatique par **Caddy**, **Docker Compose**, sauvegarde quotidienne de la base. Procédure : [`DEPLOIEMENT.md`](DEPLOIEMENT.md).
- ❓ Plateforme de distribution (pourboire).

## 11. Multijoueur asynchrone

- ✅ **Compte** : pseudo de 3 à 16 caractères et mot de passe de 8 caractères ou plus (haché), session de 30 jours. Le profil est sauvegardé sur le serveur à chaque changement ; on reprend sa partie depuis un autre PC ; le jeu reste jouable hors ligne et se resynchronise au retour ; à la création du compte, le profil local devient celui du compte.
- ✅ **Amis** : demande par pseudo, acceptée par l'autre joueur ; pas d'annuaire public.
- ✅ **Fiche d'un ami** : champion, spé, talents, équipement (légendaires compris), niveau d'objet, meilleur Mythique+, boss du raid vaincus, nombre de recrutements.
- ✅ **Recrutement** :
  - copie figée au moment du recrutement, avec un bouton « Mettre à jour la copie » ;
  - niveau d'objet plafonné au vôtre +5 ; classes en double permises ;
  - **2 amis au plus par sortie** (donjon et raid) ;
  - coût identique à un bot (5 Or par combat, 15 par clé, 5 par boss de raid) ;
  - **l'ami gagne +5 Or par sortie**, crédités à sa prochaine connexion.
- ✅ **Classement** (vous et vos amis), colonnes triables : niveau d'objet moyen, meilleur Mythique+ dans les temps, boss du raid vaincus, nombre de recrutements ; clic sur un nom pour ouvrir sa fiche.
- ✅ **Progression** : un point par jour (niveau d'objet, meilleur Mythique+, raid) ; courbe du niveau d'objet sur la fiche, comparée à la vôtre.
- ✅ Règles précisées à l'implémentation :
  - Un champion d'ami se bat à **pleine puissance avec son propre équipement** (plafonné), sans le −10 % des bots ; il n'est jamais compté comme renfort en raid.
  - Une « sortie » payée à l'ami : un combat simple, une clé Mythique+ (terminée ou abandonnée, une seule fois par clé), ou une tentative de boss de raid.
  - À la **connexion** sur un navigateur, la sauvegarde du compte remplace celle du navigateur (gardée en copie locale) ; ensuite, la sauvegarde la plus récente gagne.
  - Retirer un ami oublie aussi sa copie recrutée.
  - La progression retient 120 jours ; le jour suit le fuseau de Paris.
