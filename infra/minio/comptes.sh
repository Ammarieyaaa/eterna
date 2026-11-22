#!/bin/sh
# Compte MinIO en lecture seule qui signe les liens remis aux navigateurs (PX-12).
# Lancé par le service « minio-comptes » ; peut être relancé sans risque.
set -eu

if [ -z "${MINIO_LECTURE_USER:-}" ] || [ -z "${MINIO_LECTURE_PASSWORD:-}" ]; then
  echo "MINIO_LECTURE_* vides : liens signés par le compte principal (local seulement)."
  exit 0
fi

export MC_CONFIG_DIR=/tmp/mc
essais=0
until mc alias set local http://minio:9000 "$MINIO_ROOT_USER" "$MINIO_ROOT_PASSWORD" >/dev/null 2>&1; do
  essais=$((essais + 1))
  [ "$essais" -lt 30 ] || { echo "MinIO ne répond pas." >&2; exit 1; }
  sleep 2
done

cat > /tmp/lecture.json <<POLITIQUE
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": ["s3:GetObject", "s3:GetObjectVersion"],
      "Resource": [
        "arn:aws:s3:::${S3_BUCKET_ORIGINAUX:-originaux}/*",
        "arn:aws:s3:::${S3_BUCKET_DERIVES:-derives}/*"
      ]
    }
  ]
}
POLITIQUE

mc admin policy create local eterna-lecture /tmp/lecture.json >/dev/null
mc admin user add local "$MINIO_LECTURE_USER" "$MINIO_LECTURE_PASSWORD" >/dev/null
# « déjà attachée » n'est pas une erreur.
mc admin policy attach local eterna-lecture --user "$MINIO_LECTURE_USER" >/dev/null 2>&1 || true
echo "Compte MinIO en lecture seule prêt."
