"""Corrections de l'audit de sécurité (SEC-01) : documents, marges, CSV, configuration."""

import io
from types import SimpleNamespace

import pytest

from app.api.admin_gestion import _formule
from app.core.config import Settings
from app.services import stockage
from app.services.telechargement import bornes

PDF = b"%PDF-1.7\n%fin"
HTML = b"<script>document.title=document.domain</script>"


class FauxS3:
    """Client S3 minimal : garde les appels pour les vérifier."""

    def __init__(self, versions=None):
        self.objets: dict[str, dict] = {}
        self.supprimes: list[tuple[str, str | None]] = []
        self.versions = versions or {}

    def put_object(self, **params):
        self.objets[params["Key"]] = params

    def list_object_versions(self, Bucket, Prefix):  # noqa: N803 (nom imposé par S3)
        return self.versions

    def delete_object(self, Bucket, Key, VersionId=None):  # noqa: N803
        self.supprimes.append((Key, VersionId))


def test_type_document_lu_dans_les_octets():
    assert stockage.type_document(PDF) == ".pdf"
    assert stockage.type_document(b"\xff\xd8\xff\xe0...") == ".jpg"
    assert stockage.type_document(b"\x89PNG\r\n\x1a\n...") == ".png"
    assert stockage.type_document(HTML) is None


def test_document_html_deguise_jamais_garde_en_html():
    """Un « x.html » annoncé comme PDF devient un .bin servi en pièce jointe."""
    s3 = FauxS3()
    cle = stockage.deposer_document(io.BytesIO(HTML), "x.html", "pieces/test", s3=s3)
    assert cle.endswith(".bin")
    assert s3.objets[cle]["ContentType"] == "application/octet-stream"

    cle_pdf = stockage.deposer_document(io.BytesIO(PDF), "x.svg", "pieces/test", s3=s3)
    assert cle_pdf.endswith(".pdf")
    assert s3.objets[cle_pdf]["ContentType"] == "application/pdf"


def test_document_trop_lourd_refuse():
    gros = io.BytesIO(PDF + b"0" * stockage.TAILLE_MAX_DOCUMENT)
    with pytest.raises(stockage.FichierRefuse):
        stockage.deposer_document(gros, "a.pdf", "accords/x", s3=FauxS3())


def test_suppression_efface_chaque_version():
    """Bucket versionné : la pièce d'identité ne survit pas en version ancienne."""
    cle = "pieces/seq/piece.pdf"
    s3 = FauxS3(
        versions={
            "Versions": [
                {"Key": cle, "VersionId": "v1"},
                {"Key": cle + "x", "VersionId": "z"},
            ],
            "DeleteMarkers": [{"Key": cle, "VersionId": "m1"}],
        }
    )
    stockage.supprimer_document(cle, s3=s3)
    assert sorted(s3.supprimes) == [(cle, "m1"), (cle, "v1")]


def test_lien_document_impose_le_type(monkeypatch):
    appels = []

    class Signeur:
        def generate_presigned_url(self, operation, Params, ExpiresIn):  # noqa: N803
            appels.append(Params)
            return "https://exemple.invalid/lien"

    monkeypatch.setattr(stockage, "_client_public", lambda: Signeur())
    monkeypatch.setattr(stockage.settings, "minio_root_user", "test")
    stockage.lien_document("pieces/verification/a.pdf")
    stockage.lien_document("pieces/verification/ancien.html")
    assert appels[0]["ResponseContentType"] == "application/pdf"
    assert "ResponseContentDisposition" not in appels[0]
    assert appels[1]["ResponseContentType"] == "application/octet-stream"
    assert appels[1]["ResponseContentDisposition"].startswith("attachment")


def test_marge_s_arrete_aux_sequences_non_visibles():
    """Règles 1 et 10 : la marge ne livre rien d'une voisine bloquée ou supprimée."""
    sequence = SimpleNamespace(debut_s=30.0, fin_s=60.0)
    # Voisine visible avant (0-30), voisine bloquée après (60-90, absente de la vue).
    assert bornes(sequence, 90.0, True, [(0.0, 30.0), (30.0, 60.0)]) == (25.0, 60.0)
    # Aucune voisine visible : pas de marge.
    assert bornes(sequence, 90.0, True, [(30.0, 60.0)]) == (30.0, 60.0)
    # Deux voisines visibles : 5 s de chaque côté.
    assert bornes(sequence, 90.0, True, [(0.0, 30.0), (30.0, 60.0), (60.0, 90.0)]) == (
        25.0,
        65.0,
    )


def test_csv_neutralise_les_formules():
    for piege in ("=1+1", "+33", "-2", "@SUM(A1)", "\tcmd", "\rcmd"):
        assert _formule(piege)
    assert not _formule("")
    assert not _formule("Fonds Mémoire du Sud")
    assert not _formule(42)


SECRETS = {
    "database_url": "postgresql+psycopg://eterna:fort@db:5432/eterna",
    "minio_root_password": "fort",
    "minio_lecture_user": "eterna-lecture",
    "minio_lecture_password": "fort-aussi",
    "redis_url": "redis://:fort@redis:6379/0",
}


@pytest.mark.parametrize(
    ("champ", "valeur", "nom"),
    [
        ("database_url", "postgresql://eterna:changez-moi@db/eterna", "POSTGRES"),
        ("minio_root_password", "changez-moi-aussi", "MINIO_ROOT"),
        ("minio_lecture_user", "", "MINIO_LECTURE"),
        ("redis_url", "redis://redis:6379/0", "REDIS"),
    ],
)
def test_secrets_d_exemple_refuses_en_ligne(champ, valeur, nom):
    reglages = SECRETS | {champ: valeur}
    with pytest.raises(ValueError, match=nom):
        Settings(cookie_secure=True, secret_key="x" * 44, **reglages)


def test_cle_secrete_obligatoire_en_ligne():
    with pytest.raises(ValueError):
        Settings(cookie_secure=True, secret_key="")
    with pytest.raises(ValueError):
        Settings(cookie_secure=True, secret_key="generez-une-cle-longue-et-aleatoire")
    assert Settings(cookie_secure=True, secret_key="x" * 44, **SECRETS).cookie_secure
    # En local (sans HTTPS), aucune exigence : la démo démarre sans configuration.
    assert Settings(cookie_secure=False, secret_key="").secret_key == ""
