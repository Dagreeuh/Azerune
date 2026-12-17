# Prototype tactique — Culte du feu

Prototype jouable du Tactical RPG décrit dans [`docs/GDD.md`](docs/GDD.md).

## Lancer le jeu

```bash
cd tactics
npm install
npm run dev        # puis ouvrir http://localhost:5173
```

Accès direct à un combat : `http://localhost:5173/?combat=avantPoste` ou `?combat=forge`, `?combat=gardienne` (ajouter `&difficulte=heroique`).

Compteur de dégâts à droite (Dégâts / Soins / Subis ; clic sur un héros pour le détail par capacité).

Champion et bots : au premier lancement, on choisit son **champion principal** (Guerrier, Prêtre, Voleur, Mage, Chasseur et son Fauve, Chaman et ses totems, Druide, Paladin). La **campagne** (carte bleue du menu) fait gagner des niveaux (1 à 10, qui débloquent capacités, réactions et talents) et amène les **3 bots offerts** comme compagnons au fil de l'histoire ; le chapitre 1 débloque le mode Héroïque et les combats libres, le chapitre 2 le Mythique+. « Passer la campagne » met le champion au niveau 10, débloque tout et propose les 3 bots offerts tout de suite (les profils existants sont dans ce cas). Les autres bots s'achètent avec l'**Or** (bouton « Recruter » du menu) ; le groupe compte 4 héros, le champion toujours compris.

Mythique+ : carte **Bastion des Cendres** du menu (3 salles à la suite, limite de tours, affixes ; la clé monte ou descend selon le temps).

Raid à 6 : carte **Cœur du Brasier** du menu (le Geôlier écarlate, la Forgeronne, l'Avatar du Brasier à la suite). Le groupe compte le champion, ses bots et, tant qu'on a moins de 5 bots, des **renforts temporaires** gratuits à −20 %. Un échec fait recommencer le boss en cours ; 3 relèvements par boss pour tout le groupe.

En ligne (si le jeu est servi avec son serveur) : compte, **amis**, fiche et courbe de progression de chacun, **classement**, et recrutement de **champions d'amis** (copie figée, 2 par sortie au plus, niveau d'objet plafonné au vôtre +5). Serveur dans `server/`, déploiement décrit dans [`docs/DEPLOIEMENT.md`](docs/DEPLOIEMENT.md). Sans serveur, ces options sont masquées.

Talents, équipement, sac et revente : bouton **Champions** du menu. Chaque victoire donne de l'Or (moins l'entretien des bots) et du butin réservé au champion ; le profil est conservé dans le navigateur (`localStorage`).

## Commandes

| Action | Commande |
|---|---|
| Se déplacer | clic sur une case bleue |
| Capacités | touches `1` à `7` (ou clic), puis clic sur la cible |
| Réactions | `Q` / `E` (une seule armée par tour) |
| Fin du tour | `Espace` |
| Annuler | clic droit / `Échap` |
| Pilote automatique (héros actif) | `A` |

## Outils

```bash
npm test                          # tests du moteur
npm run sim -- gardienne 50 heroique a guerrier,pretre,chasseur,mage voleur   # simulateur : rencontre, nombre, difficulté, talents (none|a|b|each), groupe, champion (facultatif : les autres jouent en bots)
npm run mythic -- 2 8 garnison   # Mythique+ simulé : niveau, nombre de clés, affixes
npm run raid -- all 133 4         # raid simulé : boss, budget d'équipement, essais par groupe, [renforts], [relèvements par boss : 3, -1 = illimité] [tanks : paladin = remplace le Guerrier, deux = remplace le Chasseur]
npm run campagne -- 6             # campagne simulée : essais par classe de champion, [combat] (ex. c1-gardienne)
npm run build                     # build de production dans dist/
```

## Architecture

```
engine/   moteur de combat déterministe (TypeScript pur, sans Phaser)
data/     capacités, unités, états, rencontres, talents, objets (chiffres d'équilibrage)
render/   Phaser : grille, sprites générés, animation procédurale, effets, interface HTML
sim/      pilote automatique et simulateur
tests/    tests du moteur (Vitest)
server/   serveur multijoueur (Fastify + PostgreSQL) et ses tests
deploy/   Docker Compose, Caddy (HTTPS), sauvegardes
```

Le moteur reçoit une commande et renvoie une liste d'événements ; le rendu ne fait que les mettre en scène.
