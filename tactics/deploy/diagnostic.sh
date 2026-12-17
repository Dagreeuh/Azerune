#!/usr/bin/env bash
# Diagnostic de la VM avant l'installation du jeu : dit en clair ce qui passe et ce qui bloque.
# Usage : sudo bash diagnostic.sh jeu.mondomaine.fr          (sous-domaine facultatif)
#         sudo bash diagnostic.sh jeu.mondomaine.fr --hors-ligne   (sans test depuis Internet)
# Ne modifie rien sur la machine. Le test depuis Internet ouvre les ports 80 et 443 le temps du test.

DOMAIN=""; EXTERNE=1
for a in "$@"; do case "$a" in --hors-ligne) EXTERNE=0 ;; -*) ;; *) DOMAIN="$a" ;; esac; done

V=$'\e[32m'; R=$'\e[31m'; J=$'\e[33m'; G=$'\e[1m'; Z=$'\e[0m'
BLOQUE=0; ALERTE=0
ok()    { echo "  ${V}OK${Z}      $*"; }
alerte(){ echo "  ${J}ATTENTION${Z} $*"; ALERTE=$((ALERTE+1)); }
ko()    { echo "  ${R}BLOQUANT${Z} $*"; BLOQUE=$((BLOQUE+1)); }
titre() { echo; echo "${G}$*${Z}"; }

titre "1. Machine"
. /etc/os-release 2>/dev/null
[[ "${ID:-}" == ubuntu ]] && ok "$PRETTY_NAME" || alerte "système ${PRETTY_NAME:-inconnu} (guide écrit pour Ubuntu 24.04)"
CPU=$(nproc); RAM=$(awk '/MemTotal/ {print int($2/1024)}' /proc/meminfo); DISK=$(df -Pm / | awk 'NR==2 {print int($4/1024)}')
(( CPU >= 2 )) && ok "$CPU vCPU" || alerte "$CPU vCPU (2 conseillés)"
(( RAM >= 1800 )) && ok "$RAM Mo de RAM" || alerte "$RAM Mo de RAM (2 Go conseillés : la construction du jeu en a besoin)"
(( DISK >= 8 )) && ok "$DISK Go libres sur /" || ko "$DISK Go libres sur / (8 Go minimum)"
[[ $EUID -eq 0 ]] || alerte "lancé sans sudo : le test des ports sera sauté"

titre "2. Docker"
if command -v docker >/dev/null; then
  ok "$(docker --version)"
  docker compose version >/dev/null 2>&1 && ok "$(docker compose version)" || ko "plugin Compose absent : sudo apt install -y docker-compose-v2"
  docker info >/dev/null 2>&1 && ok "service Docker démarré" || ko "service Docker arrêté ou inaccessible : sudo systemctl enable --now docker"
  [[ "$(command -v docker)" == /snap/* ]] && alerte "Docker installé en snap : préférez le paquet docker.io (sudo snap remove docker)"
else
  ko "Docker absent : sudo apt install -y docker.io docker-compose-v2"
fi

titre "3. Accès sortants (installation et mises à jour)"
[[ -n "${https_proxy:-${HTTPS_PROXY:-}}" ]] && alerte "proxy détecté (${https_proxy:-$HTTPS_PROXY}) : Docker devra aussi le connaître"
sortie() { # $1 = adresse, $2 = rôle
  local code; code=$(curl -s -o /dev/null --max-time 10 -w '%{http_code}' "$1")
  [[ "$code" != 000 ]] && ok "$2" || ko "$2 injoignable ($1)"
}
sortie https://github.com "GitHub (code du jeu)"
sortie https://registry-1.docker.io/v2/ "Docker Hub (images)"
sortie https://registry.npmjs.org/ "npm (dépendances, pendant la construction)"
sortie https://acme-v02.api.letsencrypt.org/directory "Let's Encrypt (certificat HTTPS)"
sortie http://archive.ubuntu.com/ubuntu/ "dépôts Ubuntu (mises à jour système)"

titre "4. Adresse publique et sous-domaine"
IP_LOCALES=$(hostname -I 2>/dev/null)
ok "adresses de la VM : ${IP_LOCALES:-aucune}"
PUB=$(curl -s --max-time 10 https://api.ipify.org)
if [[ "$PUB" =~ ^[0-9.]+$ ]]; then
  ok "adresse publique vue depuis Internet : $PUB"
  [[ " $IP_LOCALES " == *" $PUB "* ]] || echo "          (la VM est derrière un pare-feu/NAT : il faudra rediriger 80 et 443 de $PUB vers elle)"
else
  ko "adresse publique introuvable (pas d'accès à api.ipify.org)"; PUB=""
fi
if [[ -n "$DOMAIN" ]]; then
  CIBLE=${PUB:-"l'adresse publique"}
  DNS=$(getent ahostsv4 "$DOMAIN" | awk '{print $1}' | sort -u | tr '\n' ' ')
  if [[ -z "$DNS" ]]; then ko "$DOMAIN ne pointe vers aucune adresse : créez l'enregistrement A vers $CIBLE"
  elif [[ -n "$PUB" && " $DNS" == *" $PUB "* ]]; then ok "$DOMAIN pointe vers $PUB"
  else alerte "$DOMAIN pointe vers $DNS, pas vers $CIBLE (normal si le DNS interne diffère, à vérifier depuis l'extérieur)"; fi
else
  alerte "pas de sous-domaine donné : relancez avec  sudo bash diagnostic.sh jeu.mondomaine.fr"
fi

titre "5. Ports 80 et 443 depuis Internet"
if command -v ufw >/dev/null && ufw status 2>/dev/null | grep -q "Status: active"; then
  ufw status | grep -qE '^(80|443)(/tcp)?\s+ALLOW' && ok "pare-feu local (ufw) : 80/443 autorisés" || ko "pare-feu local (ufw) actif sans 80/443 : sudo ufw allow 80,443/tcp"
fi
OCCUPE=$(ss -Hltn 2>/dev/null | awk '{print $4}' | grep -E ':(80|443)$' | tr '\n' ' ')
if [[ $EXTERNE -eq 0 || $EUID -ne 0 || -z "$PUB" ]]; then
  alerte "test depuis Internet sauté"
elif [[ -n "$OCCUPE" ]]; then
  alerte "ports déjà utilisés ($OCCUPE) : test sauté (le jeu tourne peut-être déjà ; ouvrez https://$DOMAIN)"
else
  echo "  Le test demande à check-host.net (service gratuit) de joindre $PUB depuis plusieurs pays."
  read -r -p "  Lancer le test ? [O/n] " rep
  if [[ "$rep" =~ ^[nN] ]]; then alerte "test depuis Internet sauté"; else
    TMP=$(mktemp -d); echo ok > "$TMP/index.html"
    python3 -m http.server 80 --directory "$TMP" >>"$TMP/log80" 2>&1 & P80=$!
    python3 -c 'import socket;s=socket.socket();s.setsockopt(socket.SOL_SOCKET,socket.SO_REUSEADDR,1);s.bind(("",443));s.listen()
while True: c,_=s.accept(); print("443", flush=True); c.close()' >"$TMP/log443" 2>&1 & P443=$!
    sleep 1
    verifie() { # $1 = type (http|tcp), $2 = cible ; affiche le nombre de pays qui ont joint la VM
      local id res
      id=$(curl -s --max-time 15 -H 'Accept: application/json' "https://check-host.net/check-$1?host=$2&max_nodes=3" | python3 -c 'import sys,json;print(json.load(sys.stdin)["request_id"])' 2>/dev/null) || return 1
      [[ -n "$id" ]] || return 1
      sleep 12
      res=$(curl -s --max-time 15 -H 'Accept: application/json' "https://check-host.net/check-result/$id") || return 1
      python3 -c '
import sys, json
r = json.loads(sys.argv[1]); t = sys.argv[2]; n = 0
for v in r.values():
    if not v: continue
    x = v[0]
    if (t == "http" and x and x[0] == 1) or (t == "tcp" and isinstance(x, dict) and "time" in x): n += 1
print(n)' "$res" "$1"
    }
    for p in 80 443; do
      if [[ $p == 80 ]]; then n=$(verifie http "http://$PUB/"); else n=$(verifie tcp "$PUB:443"); fi
      if [[ -z "$n" ]]; then alerte "port $p : check-host.net n'a pas répondu (voir le test manuel ci-dessous)"
      elif (( n > 0 )); then ok "port $p joignable depuis Internet ($n pays sur 3)"
      else ko "port $p injoignable depuis Internet : pare-feu de l'entreprise ou redirection manquante"; fi
    done
    : > "$TMP/log80"   # oublie les requêtes de check-host.net
    echo
    echo "  Test manuel (facultatif) : depuis un téléphone en 4G (Wi-Fi coupé), ouvrez http://$PUB/"
    read -r -p "  Appuyez sur Entrée une fois la page ouverte (ou tout de suite pour passer)… " _
    grep -q '"GET / ' "$TMP/log80" && ok "requête reçue de l'extérieur sur le port 80" || echo "          aucune requête reçue sur le port 80"
    kill "$P80" "$P443" 2>/dev/null; rm -rf "$TMP"
  fi
fi

titre "Bilan"
if (( BLOQUE == 0 )); then echo "  ${V}Rien de bloquant${Z} ($ALERTE point(s) d'attention) : la VM peut accueillir le jeu (docs/DEPLOIEMENT.md, section 2)."
else echo "  ${R}$BLOQUE point(s) bloquant(s)${Z}, $ALERTE point(s) d'attention : corrigez les lignes BLOQUANT puis relancez."; fi
