# Prototype tactique — Culte du feu

Prototype jouable du Tactical RPG décrit dans [`docs/GDD.md`](docs/GDD.md).

## Lancer le jeu

```bash
cd tactics
npm install
npm run dev        # puis ouvrir http://localhost:5173
```

Accès direct à un combat : `http://localhost:5173/?combat=avantPoste` ou `?combat=gardienne`.

## Commandes

| Action | Commande |
|---|---|
| Se déplacer | clic sur une case bleue |
| Capacités | touches `1` à `6` (ou clic), puis clic sur la cible |
| Réactions | `Q` / `E` (une seule armée par tour) |
| Fin du tour | `Espace` |
| Annuler | clic droit / `Échap` |
| Pilote automatique (héros actif) | `A` |

## Outils

```bash
npm test                          # tests du moteur
npm run sim -- gardienne 50       # simulateur d'équilibrage (50 combats)
npm run build                     # build de production dans dist/
```

## Architecture

```
engine/   moteur de combat déterministe (TypeScript pur, sans Phaser)
data/     capacités, unités, états, rencontres (chiffres d'équilibrage)
render/   Phaser : grille, sprites générés, animation procédurale, effets, interface HTML
sim/      pilote automatique et simulateur
tests/    tests du moteur (Vitest)
```

Le moteur reçoit une commande et renvoie une liste d'événements ; le rendu ne fait que les mettre en scène.
