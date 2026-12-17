#!/usr/bin/env bash
# Mises à jour du jeu depuis la branche « prod » du dépôt.
#
#   sudo bash maj.sh installer   bascule la VM sur prod et vérifie prod toutes les 5 minutes (une seule fois)
#   bash maj.sh                  met à jour tout de suite si prod a changé
#   bash maj.sh etat             version en ligne, dernières mises à jour, pause éventuelle
#   bash maj.sh retour           revient à la version précédente et met les mises à jour en pause
#   bash maj.sh reprendre        relance les mises à jour automatiques (et applique prod)
#
# Une version qui ne se construit pas ou dont l'API ne répond pas est annulée : l'ancienne reste en ligne
# et cette version n'est pas réessayée. Journal : deploy/.maj/journal (détail des constructions : build.log).

set -uo pipefail
BRANCHE=prod
# Une mise à jour peut réécrire ce fichier pendant qu'il tourne : on s'exécute depuis une copie.
if [[ -z "${MAJ_DEPLOY:-}" ]]; then
  copie=$(mktemp)
  cp "${BASH_SOURCE[0]}" "$copie"
  MAJ_DEPLOY=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd) exec bash "$copie" "$@"
fi
trap 'rm -f "${BASH_SOURCE[0]}"' EXIT
DEPLOY=$MAJ_DEPLOY
REPO=$(git -C "$DEPLOY" rev-parse --show-toplevel)
ETAT="$DEPLOY/.maj"
mkdir -p "$ETAT"

log()   { echo "$(date '+%F %T') $*" | tee -a "$ETAT/journal"; }
g()     { git -C "$REPO" "$@"; }
court() { g rev-parse --short "$1"; }

# L'API répond-elle ? (jusqu'à 60 s après le redémarrage)
sante() {
  for _ in $(seq 1 30); do
    (cd "$DEPLOY" && docker compose exec -T api node -e \
      "fetch('http://localhost:3000/api/health').then(r => process.exit(r.ok ? 0 : 1), () => process.exit(1))") >/dev/null 2>&1 && return 0
    sleep 2
  done
  return 1
}

# Met en ligne la version $1 ; en cas d'échec, remet la version actuelle.
deployer() {
  local cible=$1 avant
  avant=$(g rev-parse HEAD)
  if ! g checkout -q -B "$BRANCHE" "$cible"; then log "ÉCHEC : impossible de passer à $(court "$cible") (fichiers modifiés sur la VM ?)"; return 1; fi
  log "construction de $(court "$cible") : $(g log -1 --format=%s)"
  if (cd "$DEPLOY" && docker compose up -d --build --remove-orphans >>"$ETAT/build.log" 2>&1) && sante; then
    echo "$(date '+%F %T') $(g rev-parse HEAD) $(g log -1 --format=%s)" >>"$ETAT/historique"
    rm -f "$ETAT/echec"
    log "EN LIGNE : $(court HEAD)"
    return 0
  fi
  log "ÉCHEC de $(court "$cible") (voir deploy/.maj/build.log) : retour à $(court "$avant")"
  echo "$cible" >"$ETAT/echec"
  g checkout -q -B "$BRANCHE" "$avant"
  (cd "$DEPLOY" && docker compose up -d --build --remove-orphans >>"$ETAT/build.log" 2>&1)
  return 1
}

# Applique prod si elle a changé.
auto() {
  # première fois : la version déjà en ligne sert de point de retour
  [[ -s "$ETAT/historique" ]] || echo "$(date '+%F %T') $(g rev-parse HEAD) $(g log -1 --format=%s) (version de départ)" >>"$ETAT/historique"
  if [[ -f "$ETAT/pause" ]]; then [[ -t 1 ]] && echo "Mises à jour en pause (bash maj.sh reprendre pour les relancer)."; return 0; fi
  g fetch -q origin "$BRANCHE" || { log "ÉCHEC : impossible de lire la branche $BRANCHE sur GitHub"; return 1; }
  local cible
  cible=$(g rev-parse "origin/$BRANCHE")
  if [[ "$cible" == "$(g rev-parse HEAD)" ]]; then [[ -t 1 ]] && echo "Déjà à jour ($(court HEAD))."; return 0; fi
  if [[ -f "$ETAT/echec" && "$(cat "$ETAT/echec")" == "$cible" ]]; then [[ -t 1 ]] && echo "La version $(court "$cible") a déjà échoué : elle ne sera pas réessayée."; return 0; fi
  log "nouvelle version sur $BRANCHE : $(court "$cible")"
  deployer "$cible"
}

installer() {
  [[ $EUID -eq 0 && -n "${SUDO_USER:-}" ]] || { echo "Lancez : sudo bash maj.sh installer"; exit 1; }
  local u=$SUDO_USER
  id -nG "$u" | grep -qw docker || { echo "$u doit être dans le groupe docker : sudo usermod -aG docker $u, puis reconnectez-vous."; exit 1; }
  chown -R "$u": "$ETAT"
  sudo -u "$u" git -C "$REPO" fetch -q origin "$BRANCHE" || { echo "Branche $BRANCHE introuvable sur GitHub."; exit 1; }
  sudo -u "$u" git -C "$REPO" checkout -q -B "$BRANCHE" "origin/$BRANCHE" || { echo "Passage sur $BRANCHE impossible (fichiers modifiés sur la VM ?) : git -C $REPO status"; exit 1; }
  cat >/etc/systemd/system/azerune-maj.service <<EOF
[Unit]
Description=Azerune : mise à jour depuis la branche $BRANCHE
Wants=network-online.target
After=network-online.target docker.service

[Service]
Type=oneshot
User=$u
ExecStart=/bin/bash $DEPLOY/maj.sh auto
EOF
  cat >/etc/systemd/system/azerune-maj.timer <<EOF
[Unit]
Description=Azerune : vérifie la branche $BRANCHE toutes les 5 minutes

[Timer]
OnBootSec=2min
OnUnitActiveSec=5min

[Install]
WantedBy=timers.target
EOF
  systemctl daemon-reload
  systemctl enable --now azerune-maj.timer
  echo "Installé : la VM suit la branche $BRANCHE ; première vérification maintenant."
  exec 9>&-   # libère le verrou pour la vérification lancée au nom de $u
  sudo -u "$u" bash "$DEPLOY/maj.sh"
}

etat() {
  echo "Version en ligne : $(court HEAD) ($(g log -1 --format='%s, %cr'))"
  [[ -f "$ETAT/pause" ]] && echo "Mises à jour automatiques : EN PAUSE (bash maj.sh reprendre)" \
    || echo "Mises à jour automatiques : actives$(systemctl is-active --quiet azerune-maj.timer 2>/dev/null || echo ' (minuterie non installée : sudo bash maj.sh installer)')"
  [[ -f "$ETAT/echec" ]] && echo "Dernière version refusée : $(court "$(cat "$ETAT/echec")")"
  echo; echo "Dernières mises en ligne :"; [[ -s "$ETAT/historique" ]] && tail -n 5 "$ETAT/historique" | awk '{ $3 = substr($3, 1, 7); print "  " $0 }' || echo "  aucune"
  echo; echo "Journal :"; tail -n 8 "$ETAT/journal" 2>/dev/null || echo "  vide"
}

retour() {
  local prec
  prec=$(tail -n 2 "$ETAT/historique" 2>/dev/null | head -n 1 | awk '{print $3}')
  if [[ -z "$prec" || "$prec" == "$(g rev-parse HEAD)" ]]; then echo "Pas de version précédente connue."; exit 1; fi
  touch "$ETAT/pause"
  log "RETOUR demandé vers $(court "$prec") ; mises à jour automatiques en pause"
  if deployer "$prec"; then
    # l'historique oublie la version retirée : un 2ᵉ retour remonte encore d'un cran
    { head -n -3 "$ETAT/historique"; tail -n 1 "$ETAT/historique"; } >"$ETAT/historique.tmp" && mv "$ETAT/historique.tmp" "$ETAT/historique"
    echo "Version $(court "$prec") remise en ligne. Quand prod sera corrigée : bash maj.sh reprendre"
  fi
}

exec 9>"$ETAT/verrou"
flock -n 9 || { echo "Une mise à jour est déjà en cours."; exit 0; }
case "${1:-auto}" in
  auto) auto ;;
  etat) etat ;;
  retour) retour ;;
  reprendre) rm -f "$ETAT/pause" "$ETAT/echec"; log "mises à jour automatiques relancées"; auto ;;
  installer) installer ;;
  *) sed -n '2,9p' "$DEPLOY/maj.sh" ;;
esac
