"""Stockage objet (MinIO, compatible S3) et vérification des fichiers déposés.

Règle 2 : l'original n'est jamais modifié.
- Bucket `originaux` : écriture unique. Verrouillage d'objet (qui active les versions)
  quand MinIO le permet ; sinon versions seules. Chaque fichier reçoit une clé UUID
  générée par le serveur, et l'écriture est refusée si la clé existe déjà
  (`If-None-Match: *`).
- Bucket `derives` : couches produites par l'IA (audio extrait, aperçus, vignettes).

Toute lecture par le navigateur passe par un lien signé à durée courte.
"""

from __future__ import annotations

import hashlib
import json
import re
import shutil
import subprocess
import tempfile
import uuid
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
from typing import Any, BinaryIO

from app.core.config import settings

TAILLE_MORCEAU = 1024 * 1024  # 1 Mo

# Extension → types MIME acceptés (le navigateur n'envoie pas toujours le même).
FORMATS_AUTORISES: dict[str, tuple[str, ...]] = {
    ".mp4": ("video/mp4",),
    ".mov": ("video/quicktime",),
    ".mkv": ("video/x-matroska", "video/matroska"),
    ".avi": ("video/x-msvideo", "video/avi", "video/msvideo"),
    ".webm": ("video/webm", "audio/webm"),
    ".mp3": ("audio/mpeg", "audio/mp3"),
    ".wav": ("audio/wav", "audio/x-wav", "audio/wave", "audio/vnd.wave"),
    ".m4a": ("audio/mp4", "audio/x-m4a", "audio/m4a"),
}
# Certains navigateurs envoient un type générique : on s'en remet alors à ffprobe.
TYPES_GENERIQUES = ("application/octet-stream", "")


class FichierRefuse(ValueError):
    """Fichier refusé avant toute tâche ; le message est montré à l'archiveur."""


@dataclass(frozen=True)
class FichierVerifie:
    chemin: Path
    extension: str
    taille: int
    empreinte_sha256: str
    duree_s: float
    # Hauteur de l'image en pixels (None pour un enregistrement audio) : sert à ne
    # jamais proposer au téléchargement une qualité supérieure à l'original (B7).
    hauteur_px: int | None = None


# --- Clients S3 -----------------------------------------------------------------


def _nouveau_client(
    endpoint: str, identifiant: str | None = None, secret: str | None = None
) -> Any:
    import boto3
    from botocore.config import Config

    return boto3.client(
        "s3",
        endpoint_url=endpoint,
        aws_access_key_id=identifiant or settings.minio_root_user,
        aws_secret_access_key=secret or settings.minio_root_password,
        region_name="us-east-1",
        config=Config(signature_version="s3v4"),
    )


@lru_cache(maxsize=1)
def client() -> Any:
    """Client S3 interne (API et worker → MinIO)."""
    return _nouveau_client(settings.s3_endpoint)


@lru_cache(maxsize=1)
def _client_public() -> Any:
    """Client S3 qui signe pour l'adresse publique (le navigateur ouvre le lien).

    Avec le compte en lecture seule s'il est réglé : un lien qui fuit, ou la clé qui le
    signe, ne permet ni d'écrire ni d'effacer.
    """
    return _nouveau_client(
        settings.s3_endpoint_public,
        settings.minio_lecture_user,
        settings.minio_lecture_password,
    )


def assurer_buckets(s3: Any | None = None) -> None:
    """Crée les buckets s'ils manquent. `originaux` : verrouillage d'objet ou versions."""
    from botocore.exceptions import ClientError

    s3 = s3 or client()
    existants = {b["Name"] for b in s3.list_buckets().get("Buckets", [])}
    if settings.s3_bucket_originaux not in existants:
        try:
            # Le verrouillage d'objet active aussi les versions.
            s3.create_bucket(
                Bucket=settings.s3_bucket_originaux, ObjectLockEnabledForBucket=True
            )
        except ClientError:
            s3.create_bucket(Bucket=settings.s3_bucket_originaux)
            s3.put_bucket_versioning(
                Bucket=settings.s3_bucket_originaux,
                VersioningConfiguration={"Status": "Enabled"},
            )
    if settings.s3_bucket_derives not in existants:
        s3.create_bucket(Bucket=settings.s3_bucket_derives)


@lru_cache(maxsize=1)
def _buckets_prets() -> bool:
    """Crée les buckets au premier dépôt (MinIO peut démarrer après l'API)."""
    assurer_buckets()
    return True


# --- Vérification du fichier -------------------------------------------------------


def copier_et_hacher(
    flux: BinaryIO, destination: Path, taille_max: int
) -> tuple[int, str]:
    """Copie le flux par morceaux en calculant le SHA-256 ; s'arrête au-delà de la taille."""
    empreinte = hashlib.sha256()
    taille = 0
    with destination.open("wb") as sortie:
        while morceau := flux.read(TAILLE_MORCEAU):
            taille += len(morceau)
            if taille > taille_max:
                raise FichierRefuse(
                    f"Le fichier dépasse la taille maximale de {settings.taille_max_envoi_mo} Mo."
                )
            empreinte.update(morceau)
            sortie.write(morceau)
    if taille == 0:
        raise FichierRefuse("Le fichier est vide.")
    return taille, empreinte.hexdigest()


def sha256_fichier(chemin: Path) -> str:
    empreinte = hashlib.sha256()
    with chemin.open("rb") as f:
        while morceau := f.read(TAILLE_MORCEAU):
            empreinte.update(morceau)
    return empreinte.hexdigest()


def analyser_media(chemin: Path) -> tuple[float, int | None]:
    """Durée (s) et hauteur de l'image (px, None sans vidéo), via ffprobe.

    Refus si le fichier est illisible, ou s'il n'a ni image ni son. Un film muet est
    accepté : c'est une vraie archive ; le worker produit un silence de même durée, la
    transcription ne trouve rien et le découpage suit les plans (etape_audio).
    """
    if shutil.which("ffprobe") is None:
        raise RuntimeError("ffprobe est introuvable sur le serveur.")
    try:
        sortie = subprocess.run(
            [
                "ffprobe",
                "-v",
                "error",
                # Seulement des fichiers locaux : un média piégé ne peut ouvrir aucune
                # adresse réseau (liste de lecture HLS ou concat cachée dans un .mp4).
                "-protocol_whitelist",
                "file",
                "-print_format",
                "json",
                "-show_format",
                "-show_streams",
                str(chemin),
            ],
            capture_output=True,
            check=True,
            timeout=60,
        ).stdout
        infos = json.loads(sortie)
    except (subprocess.CalledProcessError, subprocess.TimeoutExpired, ValueError):
        raise FichierRefuse(
            "Ce fichier n'est ni une vidéo ni un enregistrement audio lisible."
        ) from None
    types = {p.get("codec_type") for p in infos.get("streams", [])}
    if not types & {"audio", "video"}:
        raise FichierRefuse("Ce fichier ne contient ni image ni son.")
    try:
        duree = float(infos.get("format", {}).get("duration", 0))
    except (TypeError, ValueError):
        duree = 0.0
    if duree <= 0:
        raise FichierRefuse("La durée de ce fichier est illisible.")
    hauteurs = [
        int(p["height"])
        for p in infos.get("streams", [])
        if p.get("codec_type") == "video"
        and p.get("height")
        # Une pochette d'album (image fixe dans un MP3) n'est pas une vidéo.
        and not (p.get("disposition") or {}).get("attached_pic")
    ]
    return round(duree, 2), (max(hauteurs) if hauteurs else None)


def verifier_fichier(
    flux: BinaryIO, nom: str | None, type_mime: str | None, dossier: Path
) -> FichierVerifie:
    """Extension, type, taille, empreinte et ffprobe, avant toute tâche.

    Le fichier est copié dans `dossier` (temporaire) ; l'appelant le supprime.
    """
    extension = Path(nom or "").suffix.lower()
    if extension not in FORMATS_AUTORISES:
        formats = ", ".join(e.lstrip(".") for e in FORMATS_AUTORISES)
        raise FichierRefuse(f"Format non accepté. Formats acceptés : {formats}.")
    type_mime = (type_mime or "").split(";")[0].strip().lower()
    if type_mime not in FORMATS_AUTORISES[extension] + TYPES_GENERIQUES:
        raise FichierRefuse("Le type du fichier ne correspond pas à son extension.")
    chemin = dossier / f"depot{extension}"
    taille, empreinte = copier_et_hacher(
        flux, chemin, settings.taille_max_envoi_mo * 1024 * 1024
    )
    duree, hauteur = analyser_media(chemin)
    return FichierVerifie(chemin, extension, taille, empreinte, duree, hauteur)


# --- Écriture et lecture ---------------------------------------------------------


def deposer_original(fichier: FichierVerifie, s3: Any | None = None) -> str:
    """Écrit l'original une seule fois sous une clé UUID. Renvoie la clé."""
    if s3 is None:
        _buckets_prets()
        s3 = client()
    cle = f"{uuid.uuid4()}{fichier.extension}"
    with fichier.chemin.open("rb") as corps:
        s3.put_object(
            Bucket=settings.s3_bucket_originaux,
            Key=cle,
            Body=corps,
            # Refusé par S3 si un objet existe déjà sous cette clé.
            IfNoneMatch="*",
            Metadata={"sha256": fichier.empreinte_sha256},
        )
    return cle


# Documents joints (formulaires d'accord, pièces, justificatifs) : le type est lu dans
# les premiers octets, jamais pris au nom ou au type annoncés par le navigateur. Un
# fichier HTML ou SVG renommé « .pdf » ne peut donc jamais être servi comme une page.
TAILLE_MAX_DOCUMENT = 10 * 1024 * 1024
TYPES_DOCUMENT = {
    ".pdf": (b"%PDF", "application/pdf"),
    ".jpg": (b"\xff\xd8\xff", "image/jpeg"),
    ".png": (b"\x89PNG", "image/png"),
}


def type_document(contenu: bytes) -> str | None:
    """Extension (.pdf, .jpg, .png) reconnue aux premiers octets, sinon None."""
    for extension, (signature, _) in TYPES_DOCUMENT.items():
        if contenu.startswith(signature):
            return extension
    return None


def deposer_document(
    flux: BinaryIO, nom: str | None, prefixe: str, s3: Any | None = None
) -> str:
    """Document joint (PDF, image) : rangé avec les originaux, jamais modifié.

    10 Mo au plus. Extension et type choisis par le serveur d'après le contenu ; un
    contenu non reconnu est gardé en `.bin`, servi seulement en pièce jointe.
    Le nom envoyé par le navigateur n'est jamais utilisé.
    """
    contenu = flux.read(TAILLE_MAX_DOCUMENT + 1)
    if len(contenu) > TAILLE_MAX_DOCUMENT:
        raise FichierRefuse("Le document dépasse 10 Mo.")
    if s3 is None:
        _buckets_prets()
        s3 = client()
    extension = type_document(contenu) or ".bin"
    type_mime = (
        TYPES_DOCUMENT[extension][1]
        if extension in TYPES_DOCUMENT
        else ("application/octet-stream")
    )
    cle = f"{prefixe}/{uuid.uuid4()}{extension}"
    s3.put_object(
        Bucket=settings.s3_bucket_originaux,
        Key=cle,
        Body=contenu,
        ContentType=type_mime,
        IfNoneMatch="*",
    )
    return cle


def supprimer_document(cle: str, s3: Any | None = None) -> None:
    """Supprime pour de bon un document gardé temporairement (pièce d'identité, P-11).

    Le bucket des originaux garde des versions : supprimer la clé seule laisserait la
    pièce en version ancienne. On efface donc chaque version de cette clé.
    Jamais utilisé pour un original d'archive : l'original n'est jamais modifié (règle 2).
    """
    if not cle.startswith("pieces/"):
        raise ValueError(
            "Seules les pièces d'identité des retraits peuvent être supprimées."
        )
    s3 = s3 or client()
    bucket = settings.s3_bucket_originaux
    versions = s3.list_object_versions(Bucket=bucket, Prefix=cle)
    a_effacer = [
        v["VersionId"]
        for groupe in ("Versions", "DeleteMarkers")
        for v in versions.get(groupe, [])
        if v.get("Key") == cle and v.get("VersionId")
    ]
    for version in a_effacer:
        s3.delete_object(Bucket=bucket, Key=cle, VersionId=version)
    if not a_effacer:
        s3.delete_object(Bucket=bucket, Key=cle)


def telecharger(cle: str, destination: Path, bucket: str | None = None) -> Path:
    """Copie locale d'un objet (le worker travaille sur une copie, jamais sur l'original)."""
    client().download_file(
        bucket or settings.s3_bucket_originaux, cle, str(destination)
    )
    return destination


def deposer_derive(chemin: Path, cle: str) -> str:
    """Couche produite par l'IA (audio, aperçu…) dans le bucket `derives`."""
    client().upload_file(str(chemin), settings.s3_bucket_derives, cle)
    return cle


def dossier_temporaire() -> tempfile.TemporaryDirectory[str]:
    return tempfile.TemporaryDirectory(prefix="eterna-")


def lien_signe(
    cle: str | None, bucket: str | None = None, nom_fichier: str | None = None
) -> str | None:
    """Lien de lecture valable `LIEN_SIGNE_DUREE_SECONDES`, ou None sans fichier.

    La signature est calculée localement : aucun appel réseau.
    """
    if not cle or not settings.minio_root_user:
        return None
    return _client_public().generate_presigned_url(
        "get_object",
        Params={
            "Bucket": bucket or settings.s3_bucket_derives,
            "Key": cle,
            # Avec un nom : le navigateur enregistre le fichier au lieu de l'ouvrir.
            **(
                {
                    "ResponseContentDisposition": "attachment; filename="
                    f'"{re.sub(r"[^A-Za-z0-9._-]", "_", nom_fichier)}"'
                }
                if nom_fichier
                else {}
            ),
        },
        ExpiresIn=settings.lien_signe_duree_secondes,
    )


def lien_document(cle: str | None) -> str | None:
    """Lien signé vers un document joint, lu par l'équipe (justificatif, vérification).

    Le type de la réponse est imposé d'après l'extension choisie par le serveur ; tout
    autre fichier (ancien dépôt, `.bin`) est livré en pièce jointe, jamais affiché.
    """
    if not cle or not settings.minio_root_user:
        return None
    extension = Path(cle).suffix.lower()
    if extension in TYPES_DOCUMENT:
        reponse = {"ResponseContentType": TYPES_DOCUMENT[extension][1]}
    else:
        reponse = {
            "ResponseContentType": "application/octet-stream",
            "ResponseContentDisposition": 'attachment; filename="document.bin"',
        }
    return _client_public().generate_presigned_url(
        "get_object",
        Params={"Bucket": settings.s3_bucket_originaux, "Key": cle, **reponse},
        ExpiresIn=settings.lien_signe_duree_secondes,
    )
