#!/usr/bin/env bash
# Configure le déploiement continu (CD-02) : variables du dépôt, environnement « demo »,
# secrets SSH. À lancer UNE fois, depuis la racine du dépôt, par la personne qui a la VM
# (CD-01) et la clé privée de GitHub Actions (eterna_actions).
#
#   scripts/configurer_cd.sh --hote <IP ou domaine> --domaine <domaine> --cle ./eterna_actions
#
# La clé privée est lue par gh sur ce poste et envoyée chiffrée à GitHub : elle n'est
# jamais affichée ni écrite ailleurs. Supprimez-la ensuite de votre poste.
set -euo pipefail

DEPOT="Ammarieyaaa/eterna"
UTILISATEUR="deploiement"
hote="" domaine="" cle=""
while [ $# -gt 0 ]; do
  case "$1" in
    --hote) hote="$2"; shift 2 ;;
    --domaine) domaine="$2"; shift 2 ;;
    --cle) cle="$2"; shift 2 ;;
    --utilisateur) UTILISATEUR="$2"; shift 2 ;;
    *) echo "Option inconnue : $1" >&2; exit 2 ;;
  esac
done
[ -n "$hote" ] && [ -n "$domaine" ] && [ -n "$cle" ] || {
  sed -n '2,9p' "$0"; exit 2; }
[ -f "$cle" ] || { echo "Clé introuvable : $cle" >&2; exit 2; }
grep -q "PRIVATE KEY" "$cle" || { echo "$cle n'est pas une clé privée SSH." >&2; exit 2; }
case "$domaine" in http*|*/*) echo "Domaine sans https:// ni chemin : $domaine" >&2; exit 2 ;; esac

echo "Empreinte de la clé d'hôte de $hote (ssh-keyscan)…"
empreinte="$(ssh-keyscan -t ed25519 "$hote" 2>/dev/null | ssh-keygen -lf - | awk '{print $2}')"
[ -n "$empreinte" ] || { echo "Impossible de joindre $hote en SSH." >&2; exit 1; }
echo "  $empreinte"
echo "Comparez-la à celle affichée sur la VM :"
echo "  ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub"
read -r -p "Elles sont identiques ? (oui/non) " reponse
[ "$reponse" = "oui" ] || { echo "Arrêt : empreinte non confirmée."; exit 1; }

echo "Variables du dépôt…"
gh variable set DEMO_HOTE --repo "$DEPOT" --body "$hote"
gh variable set DEMO_UTILISATEUR --repo "$DEPOT" --body "$UTILISATEUR"
gh variable set DEMO_DOMAINE --repo "$DEPOT" --body "$domaine"

echo "Environnement « demo » et ses secrets…"
gh api -X PUT "repos/$DEPOT/environments/demo" >/dev/null
gh secret set DEMO_CLE_SSH --repo "$DEPOT" --env demo < "$cle"
gh secret set DEMO_EMPREINTE_SSH --repo "$DEPOT" --env demo --body "$empreinte"

echo
echo "Fait. Vérification : gh variable list --repo $DEPOT ; gh secret list --repo $DEPOT --env demo"
echo "Premier déploiement : gh workflow run CD --repo $DEPOT && gh run watch --repo $DEPOT"
echo "Puis supprimez la clé privée de ce poste : shred -u \"$cle\""
