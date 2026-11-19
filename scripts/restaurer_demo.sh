#!/usr/bin/env bash
# Restaure la démo (CD-03) depuis une sauvegarde de scripts/sauvegarder_demo.sh.
# Objectif : moins de 5 minutes. Le temps total est affiché à la fin.
#
# Usage (depuis la racine du dépôt) :
#   scripts/restaurer_demo.sh ~/sauvegardes/demo-AAAA-MM-JJ-HHMM
# Sur la VM :
#   COMPOSE="docker compose -f docker-compose.yml -f docker-compose.prod.yml" scripts/restaurer_demo.sh <dossier>
#
# ATTENTION : remplace le contenu actuel de la base et de MinIO par la sauvegarde.
# Le journal immuable (règle 12) est restauré tel quel : on revient à l'état sauvegardé.
set -euo pipefail

COMPOSE="${COMPOSE:-docker compose}"
SOURCE="${1:?Indiquez le dossier de sauvegarde.}"
RACINE="$(cd "$(dirname "$0")/.." && pwd)"
debut=$(date +%s)
cd "$RACINE"

[ -f "$SOURCE/base.dump" ] && [ -f "$SOURCE/minio.tgz" ] || {
  echo "Sauvegarde incomplète dans $SOURCE (base.dump et minio.tgz attendus)." >&2; exit 2; }
echo "Vérification des empreintes…"
( cd "$SOURCE" && sha256sum -c SHA256SUMS )

if [ "${CONFIRMER:-}" != "oui" ]; then
  read -r -p "Remplacer la base et les fichiers actuels par cette sauvegarde ? (oui/non) " reponse
  [ "$reponse" = "oui" ] || { echo "Annulé."; exit 1; }
fi

echo "Arrêt de l'API, du worker et de l'interface…"
$COMPOSE stop api worker web >/dev/null 2>&1 || true
$COMPOSE up -d db minio redis >/dev/null

conteneur_minio="$($COMPOSE ps -q minio)"
volume_minio="$(docker inspect -f '{{range .Mounts}}{{if eq .Destination "/data"}}{{.Name}}{{end}}{{end}}' "$conteneur_minio")"

echo "Base de données…"
# Le journal refuse UPDATE, DELETE et TRUNCATE (règle 12) : on repart d'un schéma vide,
# puis pg_restore recrée tables, données, vue, déclencheur et index.
$COMPOSE exec -T db sh -c \
  'psql -q -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "DROP SCHEMA public CASCADE; CREATE SCHEMA public;"'
$COMPOSE exec -T db sh -c 'pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --no-owner' \
  < "$SOURCE/base.dump"

echo "Fichiers MinIO (volume $volume_minio)…"
$COMPOSE stop minio >/dev/null
docker run --rm -v "$volume_minio":/data -v "$(realpath "$SOURCE")":/sauvegarde:ro redis:7-alpine \
  sh -c 'find /data -mindepth 1 -delete && tar xzf /sauvegarde/minio.tgz -C /data'

echo "Redémarrage…"
$COMPOSE up -d >/dev/null
echo "Démo restaurée en $(( $(date +%s) - debut )) s."
