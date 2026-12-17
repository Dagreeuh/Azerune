# Déploiement du serveur multijoueur

Le jeu et son API tournent sur une seule VM avec Docker Compose :

| Service | Rôle |
|---|---|
| `web` | Caddy : sert le jeu, obtient et renouvelle le certificat HTTPS, relaie `/api/*` vers `api` |
| `api` | serveur Node (Fastify) : comptes, sauvegardes, amis, classement |
| `db` | PostgreSQL 17 (volume Docker `db`) |
| `backup` | `pg_dump` quotidien compressé dans `deploy/backups/`, 14 jours gardés |

Seul Caddy est exposé (ports 80 et 443). La base et l'API ne sont joignables que par le réseau interne de Compose.

## 0. Créer et vérifier la VM (Proxmox)

### Créer la VM

1. **Image Ubuntu.** Dans Proxmox : nœud → stockage `local` → **ISO Images** → **Download from URL**. Collez le lien de l'ISO « Server install image » d'Ubuntu **24.04 LTS** (page `releases.ubuntu.com/24.04`), puis **Query URL** → **Download**.
2. **Create VM** (bouton en haut à droite) :
   - *General* : nom `jeu` ;
   - *OS* : l'ISO téléchargée ;
   - *System* : valeurs par défaut, cochez **Qemu Agent** ;
   - *Disks* : **20 Go**, bus SCSI (cochez *Discard* si le stockage est sur SSD) ;
   - *CPU* : **2 cœurs**, type `host` ;
   - *Memory* : **2048 Mo** ;
   - *Network* : le pont (`vmbr…`) et, s'il y en a un, le **tag VLAN de la DMZ** donnés par le service informatique ; modèle VirtIO.
3. **Start**, puis **Console** : installez Ubuntu avec les choix par défaut, sauf :
   - réseau : une **adresse IPv4 fixe** (Edit IPv4 → Manual), c'est vers elle que le pare-feu redirigera 80 et 443 ;
   - cochez **Install OpenSSH server** ;
   - dans « Featured server snaps », **ne cochez pas Docker** (on installe le paquet Ubuntu, plus simple à maintenir).
4. Après le redémarrage, connectez-vous en SSH depuis votre PC (`ssh utilisateur@ip-de-la-vm`) et installez le nécessaire :

```bash
sudo apt update && sudo apt full-upgrade -y
sudo apt install -y qemu-guest-agent docker.io docker-compose-v2 git
sudo systemctl enable --now qemu-guest-agent docker
sudo usermod -aG docker $USER    # docker sans sudo, après reconnexion
```

Les mises à jour de sécurité d'Ubuntu s'installent ensuite toutes seules (`unattended-upgrades`, actif par défaut).

### Vérifier qu'elle convient

Le script `deploy/diagnostic.sh` vérifie, sans rien modifier : la machine, Docker, les accès sortants (GitHub, Docker Hub, npm, Let's Encrypt), l'adresse publique, le sous-domaine et l'ouverture des ports 80 et 443 depuis Internet.

1. Sur GitHub, ouvrez `tactics/deploy/diagnostic.sh`, bouton **Raw**, copiez tout.
2. Sur la VM : `nano diagnostic.sh`, collez, enregistrez (Ctrl+O, Entrée, Ctrl+X).
3. Lancez-le avec votre sous-domaine (même s'il n'est pas encore créé) :

```bash
sudo bash diagnostic.sh jeu.mondomaine.fr
```

Le test des ports demande votre accord : il ouvre 80 et 443 quelques secondes et fait appeler la VM par `check-host.net` depuis 3 pays. Il propose ensuite un test manuel : ouvrir `http://adresse-publique/` depuis un téléphone en 4G. Ajoutez `--hors-ligne` pour sauter ce test.

Chaque ligne est marquée **OK**, **ATTENTION** ou **BLOQUANT**, avec la correction à faire. Relancez après chaque correction ; quand le bilan indique « Rien de bloquant », passez à l'installation.

### Si le certificat HTTPS n'arrive pas

Le navigateur affiche `SSL_ERROR_INTERNAL_ERROR_ALERT` et `docker compose logs web` montre `acme:error:tls … remote error: tls: internal error` : Let's Encrypt n'arrive pas à joindre Caddy tel quel. Causes vues en pratique :

- **Inspection SSL/TLS du pare-feu** (ex. Sophos XGS) qui déchiffre le trafic vers la VM : ajoutez une exclusion pour l'IP de la VM.
- Redirection (DNAT) des ports 80 et 443 absente, ou ports déjà pris par un service du pare-feu (portail VPN ou utilisateur) côté WAN.

Après correction : `docker compose restart web`, puis `docker compose logs -f web` doit afficher `certificate obtained successfully`.

## 1. Prérequis

- Une VM Linux (2 vCPU, 2 Go de RAM et 10 Go de disque suffisent largement pour un groupe d'amis).
- Docker Engine et le plugin Compose (`docker compose version`), voir la section 0.
- Un **sous-domaine** (ex. `jeu.exemple.fr`) dont l'enregistrement DNS `A` (et `AAAA` en IPv6) pointe vers l'**IP publique** de la VM.
- Les ports **80 et 443** ouverts depuis Internet vers la VM : 80 sert à obtenir le certificat Let's Encrypt et à rediriger vers HTTPS.
- **Au travail** : demandez l'accord du service informatique avant d'exposer la VM. Le mieux est de la placer dans une **DMZ isolée du réseau interne**, sans accès au reste du SI. Le serveur n'a besoin d'aucun accès sortant, sauf vers Let's Encrypt et Docker Hub pour l'installation et les mises à jour.

## 2. Installation

```bash
git clone <dépôt> azerune
cd azerune/tactics/deploy
cp .env.example .env
nano .env
docker compose up -d --build
```

Dans `.env` :

- `DOMAIN` : le sous-domaine ;
- `DB_PASSWORD` : une longue chaîne aléatoire, par exemple obtenue avec `openssl rand -base64 32`.

Ce fichier n'est pas versionné ; ne le partagez pas.

Le premier démarrage construit les images, crée les tables, puis Caddy obtient le certificat (quelques secondes).

Vérifications :

```bash
docker compose ps
curl https://jeu.exemple.fr/api/health
docker compose logs -f api
```

`docker compose ps` doit montrer les 4 services démarrés et `db` en état « healthy ». La commande `curl` doit répondre `{"ok":true}`.

Ouvrez ensuite `https://jeu.exemple.fr` : l'écran du jeu propose « Se connecter / créer un compte ».

## 3. Comptes et amis

- Chaque joueur crée son compte dans le jeu (pseudo de 3 à 16 caractères, mot de passe de 8 caractères ou plus). Pas d'adresse e-mail, pas de mot de passe oublié : en cas d'oubli, voyez la section 6.
- À la création du compte, le profil du navigateur devient celui du compte. À la connexion sur un autre PC, c'est la sauvegarde du compte qui est chargée (celle du navigateur est gardée en copie locale).
- Les amis s'ajoutent par pseudo, depuis l'écran **Amis** ; il n'y a pas d'annuaire public.

## 4. Sauvegardes

Chaque jour, le service `backup` écrit `deploy/backups/tactics-AAAA-MM-JJ.sql.gz` et efface les fichiers de plus de 14 jours. Copiez ce dossier ailleurs de temps en temps (autre machine, stockage du travail).

Restauration, en remplaçant le nom du fichier par celui voulu :

```bash
cd azerune/tactics/deploy
docker compose stop api
docker compose exec -T db psql -U tactics -d postgres -c "DROP DATABASE tactics" -c "CREATE DATABASE tactics"
gunzip -c backups/tactics-2026-12-16.sql.gz | docker compose exec -T db psql -q -U tactics tactics
docker compose start api
```

## 5. Mises à jour automatiques

La VM suit la branche **`prod`** du dépôt : la version en ligne est toujours celle de `prod`. Pour mettre une modification en ligne, on la pousse sur `prod` ; la VM s'en aperçoit en 5 minutes au plus, reconstruit le jeu et redémarre. Les joueurs n'ont qu'à recharger la page.

Installation, une seule fois, sur la VM :

```bash
cd ~/Azerune/tactics/deploy
sudo bash maj.sh installer
```

La VM passe sur `prod`, une minuterie système vérifie `prod` toutes les 5 minutes, et une première mise à jour est faite tout de suite.

| Commande (dans `tactics/deploy`) | Effet |
|---|---|
| `bash maj.sh etat` | version en ligne, dernières mises en ligne, journal |
| `bash maj.sh` | vérifie `prod` tout de suite, sans attendre les 5 minutes |
| `bash maj.sh retour` | remet la version précédente et **met les mises à jour en pause** (relancer pour remonter encore d'une version) |
| `bash maj.sh reprendre` | relance les mises à jour automatiques et applique `prod` |

Sécurités :

- une version qui ne se construit pas, ou dont l'API ne répond pas dans la minute, est annulée : l'ancienne reste en ligne et cette version n'est pas réessayée ;
- les tables de la base sont mises à jour au démarrage de l'API ; la sauvegarde quotidienne (section 4) permet de revenir en arrière sur les données ;
- journal : `deploy/.maj/journal`, détail des constructions : `deploy/.maj/build.log`, ou `journalctl -u azerune-maj`.

Mise à jour manuelle (sans la minuterie) : `git pull` puis `docker compose up -d --build` dans `tactics/deploy`.

## 6. Administration courante

Réinitialiser le mot de passe d'un joueur : supprimez son compte, puis il en recrée un. Sa sauvegarde reste dans son navigateur et devient celle du nouveau compte. Les amitiés sont à refaire.

```bash
docker compose exec db psql -U tactics tactics -c "DELETE FROM users WHERE pseudo_lc = lower('Pseudo')"
```

Autres commandes :

- Voir les comptes : `docker compose exec db psql -U tactics tactics -c "SELECT id, pseudo, created_at FROM users"`
- Arrêter le service : `docker compose down` (les données restent dans le volume `db`).
- Tout effacer, **données comprises** : `docker compose down -v`.

## 7. Sécurité

- Mots de passe hachés avec scrypt ; session dans un cookie `HttpOnly`, `Secure`, `SameSite=Strict` (30 jours).
- 10 échecs de connexion en 10 minutes depuis une même IP bloquent temporairement les essais.
- En-têtes HTTPS stricts (HSTS, `nosniff`, `no-referrer`, interdiction de l'affichage dans un cadre).
- Corps de requête limité à 1 Mo.
- Fuseau horaire des « jours » de progression : variable `TZ` (par défaut `Europe/Paris`), modifiable dans `.env`.

## 8. Développement local (sans Docker)

```bash
docker run -d --name pg -e POSTGRES_PASSWORD=dev -p 5432:5432 postgres:17-alpine
cd tactics/server
npm install
DATABASE_URL=postgres://postgres:dev@localhost:5432/postgres COOKIE_SECURE=false npm run dev
cd ..
npm run dev
```

Lancez le serveur, puis le jeu dans un autre terminal. Vite relaie `/api` vers `localhost:3000`.

- Tests du serveur : `cd tactics/server && npm test` (Postgres en mémoire, aucune installation requise).
- Sans serveur joignable (fichier statique, page hébergée ailleurs), le jeu passe en mode hors ligne et masque les options en ligne.
