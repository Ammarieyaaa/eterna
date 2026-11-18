"""Stockage objet (MinIO, compatible S3).

Toute lecture passe par un lien signé à durée courte : aucun fichier n'est public.

Reste à faire (P-01) :
- dépôt de l'original en écriture unique, avec empreinte SHA-256 ;
- vérification du type et de la taille, analyse ffprobe avant traitement.
"""

from functools import lru_cache
from typing import Any

from app.core.config import settings


@lru_cache(maxsize=1)
def _client_public() -> Any:
    """Client S3 qui signe pour l'adresse publique (le navigateur ouvre le lien)."""
    import boto3
    from botocore.config import Config

    return boto3.client(
        "s3",
        endpoint_url=settings.s3_endpoint_public,
        aws_access_key_id=settings.minio_root_user,
        aws_secret_access_key=settings.minio_root_password,
        region_name="us-east-1",
        config=Config(signature_version="s3v4"),
    )


def lien_signe(cle: str | None, bucket: str | None = None) -> str | None:
    """Lien de lecture valable `LIEN_SIGNE_DUREE_SECONDES`, ou None sans fichier.

    La signature est calculée localement : aucun appel réseau.
    """
    if not cle or not settings.minio_root_user:
        return None
    return _client_public().generate_presigned_url(
        "get_object",
        Params={"Bucket": bucket or settings.s3_bucket_derives, "Key": cle},
        ExpiresIn=settings.lien_signe_duree_secondes,
    )
