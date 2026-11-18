#!/usr/bin/env bash
# Prépare la VM de démo d'Eterna (ticket CD-01) : Ubuntu 24.04 LTS, à lancer UNE FOIS en root,
# mais sans risque à relancer (chaque étape vérifie d'abord ce qui est déjà fait).
#
#   sudo bash preparer-vm.sh [--cle-publique "ssh-ed25519 AAAA… actions"]
#
# Ce que fait le script :
#   1. mises à jour du système et mises à jour de sécurité automatiques (unattended-upgrades) ;
#   2. Docker Engine et le plugin compose, depuis le dépôt officiel de Docker ;
#   3. l'utilisateur « deploiement » : groupe docker, SANS sudo ;
#   4. le pare-feu ufw : 22, 80 et 443 seulement ;
#   5. SSH : connexion par mot de passe désactivée (par clé uniquement) ;
#   6. le dossier /opt/eterna ;
#   7. la clé de déploiement (lecture seule) pour cloner le dépôt privé : le script la crée
#      et affiche la clé PUBLIQUE à ajouter dans GitHub (Settings → Deploy keys, sans écriture).
#
# Règle 5 : le traitement reste local. Ce script n'installe aucun service d'IA tiers et
# n'ouvre aucun port autre que 22, 80 et 443.
#
# Ce que le script ne fait PAS : créer la VM, le nom DNS, la clé SSH de GitHub Actions
# (CD-02) et le fichier .env (jamais commité). Voir docs/deploiement.md.

set -euo pipefail

UTILISATEUR="deploiement"
DOSSIER="/opt/eterna"
CLE_DEPOT="eterna_depot"
# Empreinte publiée par GitHub pour sa clé SSH ed25519 :
# https://docs.github.com/fr/authentication/keeping-your-account-and-data-secure/githubs-ssh-key-fingerprints
EMPREINTE_GITHUB="SHA256:+DiY3wvvV6TuJJhbpZisF/zLDA0zPMSvHdkr4UvCOqU"
CLE_PUBLIQUE_ACTIONS=""

etape() { printf '\n==> %s\n' "$*"; }
info() { printf '    %s\n' "$*"; }
echec() {
  printf 'ERREUR : %s\n' "$*" >&2
  exit 1
}

while [ $# -gt 0 ]; do
  case "$1" in
    --cle-publique)
      [ $# -ge 2 ] || echec "--cle-publique attend une clé publique SSH entre guillemets."
      CLE_PUBLIQUE_ACTIONS="$2"
      shift 2
      ;;
    -h | --help)
      sed -n '2,22p' "$0"
      exit 0
      ;;
    *) echec "Argument inconnu : $1 (voir --help)." ;;
  esac
done

[ "$(id -u)" -eq 0 ] || echec "Lancez ce script avec sudo : sudo bash $0"
[ -r /etc/os-release ] || echec "Système inconnu : /etc/os-release est introuvable."
# shellcheck disable=SC1091
. /etc/os-release
[ "${ID:-}" = "ubuntu" ] || echec "Ce script est écrit pour Ubuntu (système détecté : ${ID:-inconnu})."

export DEBIAN_FRONTEND=noninteractive

# --- 1. Mises à jour ---------------------------------------------------------------

etape "Mises à jour du système"
apt-get update -qq
apt-get upgrade -y -qq
apt-get install -y -qq ca-certificates curl gnupg git ufw openssh-server unattended-upgrades

etape "Mises à jour de sécurité automatiques"
# Fichier écrit en entier à chaque fois : le résultat est le même, qu'on relance ou non.
cat >/etc/apt/apt.conf.d/20auto-upgrades <<'EOF'
APT::Periodic::Update-Package-Lists "1";
APT::Periodic::Unattended-Upgrade "1";
EOF
info "unattended-upgrades actif (mises à jour de sécurité chaque jour)."

# --- 2. Docker Engine et plugin compose ----------------------------------------------

etape "Docker Engine et plugin compose (dépôt officiel de Docker)"
install -m 0755 -d /etc/apt/keyrings
if [ ! -s /etc/apt/keyrings/docker.asc ]; then
  curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
  chmod a+r /etc/apt/keyrings/docker.asc
fi
cat >/etc/apt/sources.list.d/docker.sources <<EOF
Types: deb
URIs: https://download.docker.com/linux/ubuntu
Suites: ${UBUNTU_CODENAME:-${VERSION_CODENAME}}
Components: stable
Signed-By: /etc/apt/keyrings/docker.asc
EOF
apt-get update -qq
apt-get install -y -qq docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
systemctl enable --now docker
info "$(docker --version) ; $(docker compose version)"

# --- 3. Utilisateur de déploiement ---------------------------------------------------

etape "Utilisateur « ${UTILISATEUR} » (groupe docker, sans sudo)"
if ! id "$UTILISATEUR" >/dev/null 2>&1; then
  # Sans mot de passe : on ne s'y connecte que par clé SSH.
  adduser --disabled-password --gecos "" "$UTILISATEUR" >/dev/null
  info "Utilisateur créé."
fi
usermod -aG docker "$UTILISATEUR"
for groupe in sudo admin; do
  if id -nG "$UTILISATEUR" | tr ' ' '\n' | grep -qx "$groupe"; then
    gpasswd -d "$UTILISATEUR" "$groupe" >/dev/null
    info "Retiré du groupe ${groupe}."
  fi
done
info "Attention : être dans le groupe docker donne, de fait, les droits de root sur la VM."
info "La clé SSH de ${UTILISATEUR} ne doit donc servir qu'à GitHub Actions et aux membres de confiance."

BASE="/home/${UTILISATEUR}"
install -d -m 700 -o "$UTILISATEUR" -g "$UTILISATEUR" "${BASE}/.ssh"
touch "${BASE}/.ssh/authorized_keys"
chown "$UTILISATEUR:$UTILISATEUR" "${BASE}/.ssh/authorized_keys"
chmod 600 "${BASE}/.ssh/authorized_keys"

if [ -n "$CLE_PUBLIQUE_ACTIONS" ]; then
  case "$CLE_PUBLIQUE_ACTIONS" in
    ssh-ed25519\ * | ssh-rsa\ * | ecdsa-sha2-*) ;;
    *) echec "--cle-publique ne ressemble pas à une clé publique SSH (ssh-ed25519 AAAA…)." ;;
  esac
  if grep -qxF "$CLE_PUBLIQUE_ACTIONS" "${BASE}/.ssh/authorized_keys"; then
    info "Clé publique déjà autorisée."
  else
    printf '%s\n' "$CLE_PUBLIQUE_ACTIONS" >>"${BASE}/.ssh/authorized_keys"
    info "Clé publique ajoutée à ${BASE}/.ssh/authorized_keys."
  fi
fi

# --- 4. Pare-feu ----------------------------------------------------------------------

etape "Pare-feu ufw : 22, 80 et 443 seulement"
ufw default deny incoming >/dev/null
ufw default allow outgoing >/dev/null
ufw allow 22/tcp >/dev/null
ufw allow 80/tcp >/dev/null
ufw allow 443/tcp >/dev/null
ufw --force enable >/dev/null
info "$(ufw status | tr '\n' ';')"
info "Docker ouvre lui-même les ports qu'il publie, en contournant ufw : docker-compose.yml lie"
info "tous les services à 127.0.0.1, sauf Caddy (80 et 443) dans docker-compose.prod.yml."

# --- 5. SSH : par clé uniquement --------------------------------------------------------

etape "SSH : connexion par mot de passe désactivée"
# On ne ferme la porte que s'il reste une clé pour entrer, sinon la VM serait inaccessible.
cles_trouvees=0
for fichier in "${BASE}/.ssh/authorized_keys" "/home/${SUDO_USER:-root}/.ssh/authorized_keys" /root/.ssh/authorized_keys; do
  if [ -s "$fichier" ] && grep -qE '^(ssh-|ecdsa-)' "$fichier"; then
    cles_trouvees=1
  fi
done
[ "$cles_trouvees" -eq 1 ] || echec "Aucune clé SSH autorisée trouvée : la désactivation du mot de passe vous enfermerait dehors. Relancez avec --cle-publique \"ssh-ed25519 …\" ou ajoutez votre clé à ~/.ssh/authorized_keys, puis relancez."

# Le préfixe « 00- » passe avant 50-cloud-init.conf : avec sshd, la première valeur lue gagne.
cat >/etc/ssh/sshd_config.d/00-eterna.conf <<'EOF'
# Écrit par infra/deploiement/preparer-vm.sh (CD-01).
PasswordAuthentication no
KbdInteractiveAuthentication no
PermitRootLogin no
PubkeyAuthentication yes
EOF
chmod 644 /etc/ssh/sshd_config.d/00-eterna.conf
sshd -t || echec "La configuration SSH est invalide : rien n'a été rechargé."
systemctl reload ssh
info "Mot de passe SSH : $(sshd -T | awk '$1 == "passwordauthentication" {print $2}') (attendu : no)"

# --- 6. Dossier de l'application ----------------------------------------------------------

etape "Dossier ${DOSSIER}"
install -d -m 755 -o "$UTILISATEUR" -g "$UTILISATEUR" "$DOSSIER"

# --- 7. Clé de déploiement (lecture seule) ------------------------------------------------

etape "Clé de déploiement GitHub (lecture seule)"
CHEMIN_CLE="${BASE}/.ssh/${CLE_DEPOT}"
if [ ! -f "$CHEMIN_CLE" ]; then
  runuser -u "$UTILISATEUR" -- ssh-keygen -q -t ed25519 -f "$CHEMIN_CLE" -N "" -C "eterna-vm-demo (lecture seule)"
  info "Clé créée."
fi

CONFIG="${BASE}/.ssh/config"
if ! grep -q "^# eterna-depot$" "$CONFIG" 2>/dev/null; then
  cat >>"$CONFIG" <<EOF
# eterna-depot
Host github.com
    HostName github.com
    User git
    IdentityFile ~/.ssh/${CLE_DEPOT}
    IdentitiesOnly yes
EOF
fi
chown "$UTILISATEUR:$UTILISATEUR" "$CONFIG"
chmod 600 "$CONFIG"

# On vérifie que github.com est bien GitHub avant de lui faire confiance (pas de « oui » à l'aveugle).
if ! runuser -u "$UTILISATEUR" -- ssh-keygen -F github.com >/dev/null 2>&1; then
  cle_github="$(ssh-keyscan -t ed25519 github.com 2>/dev/null)"
  [ -n "$cle_github" ] || echec "github.com ne répond pas : relancez le script quand le réseau fonctionne."
  empreinte_lue="$(printf '%s\n' "$cle_github" | ssh-keygen -lf - | awk '{print $2}')"
  [ "$empreinte_lue" = "$EMPREINTE_GITHUB" ] ||
    echec "L'empreinte de github.com (${empreinte_lue}) ne correspond pas à celle publiée par GitHub. Rien n'a été enregistré."
  printf '%s\n' "$cle_github" >>"${BASE}/.ssh/known_hosts"
  chown "$UTILISATEUR:$UTILISATEUR" "${BASE}/.ssh/known_hosts"
  chmod 644 "${BASE}/.ssh/known_hosts"
  info "github.com reconnu (empreinte vérifiée)."
fi

etape "Terminé"
cat <<EOF
Prochaines étapes (à la main, voir docs/deploiement.md) :

1. Ajoutez cette clé PUBLIQUE dans GitHub : dépôt → Settings → Deploy keys → Add deploy key,
   en laissant « Allow write access » DÉCOCHÉ :

$(cat "${CHEMIN_CLE}.pub")

2. Clonez le dépôt :
     sudo -iu ${UTILISATEUR}
     git clone git@github.com:Ammarieyaaa/eterna.git ${DOSSIER}

3. Créez ${DOSSIER}/.env (droits 600), puis lancez la pile.
EOF
