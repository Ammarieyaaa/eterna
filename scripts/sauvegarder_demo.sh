#!/usr/bin/env bash
# Sauvegarde de la démo (CD-03) : base PostgreSQL + fichiers MinIO, avec empreintes.
#
# Usage (depuis la racine du dépôt) :
#   scripts/sauvegarder_demo.sh                 # dans ~/sauvegardes/demo-AAAA-MM-JJ-HHMM
#   scripts/sauvegarder_demo.sh /chemin/dossier
# Sur la VM, avec le fichier de production :
#   COMPOSE="docker compose -f docker-compose.yml -f docker-compose.prod.yml" scripts/sauvegarder_demo.sh
#
# La sauvegarde reste HORS du dépôt (vidéos et données personnelles). Copiez-la ensuite
# hors de la machine (scp) : la machine est elle-même le point de défaillance.
set -euo pipefail

COMPOSE="${COMPOSE:-docker compose}"
DESTINATION="${1:-$HOME/sauvegardes/demo-$(date +%F-%H%M)}"
RACINE="$(cd "$(dirname "$0")/.." && pwd)"

case "$(realpath -m "$DESTINATION")/" in
  "$RACINE"/*) echo "Refusé : la sauvegarde doit être hors du dépôt ($RACINE)." >&2; exit 2 ;;
esac
cd "$RACINE"
mkdir -p "$DESTINATION"

# Volume MinIO réellement monté (le nom dépend du projet compose).
conteneur_minio="$($COMPOSE ps -q minio)"
[ -n "$conteneur_minio" ] || { echo "MinIO ne tourne pas : lancez la pile d'abord." >&2; exit 1; }
volume_minio="$(docker inspect -f '{{range .Mounts}}{{if eq .Destination "/data"}}{{.Name}}{{end}}{{end}}' "$conteneur_minio")"

echo "Base de données…"
umask 077  # la sauvegarde contient des données personnelles : lisible par vous seul
$COMPOSE exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" -Fc "$POSTGRES_DB"' > "$DESTINATION/base.dump"

echo "Fichiers MinIO (volume $volume_minio)…"
# Le conteneur écrit en root : on rend l'archive à l'utilisateur qui sauvegarde.
docker run --rm -v "$volume_minio":/data:ro -v "$DESTINATION":/sauvegarde redis:7-alpine \
  sh -c "tar czf /sauvegarde/minio.tgz -C /data . && chown $(id -u):$(id -g) /sauvegarde/minio.tgz && chmod 600 /sauvegarde/minio.tgz"

( cd "$DESTINATION" && sha256sum base.dump minio.tgz > SHA256SUMS )
echo "Sauvegarde prête dans $DESTINATION :"
ls -lh "$DESTINATION"
