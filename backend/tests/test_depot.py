"""Dépôt d'une archive (P-01) : S3 et file RQ simulés, vrai ffprobe sur un petit fichier."""

import hashlib
import json
import shutil
import subprocess
import uuid
from collections.abc import Iterator
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.api.archives import TACHE_PREPARER, file_preparation
from app.core.db import get_db
from app.core.limiter import limiter
from app.core.security import utilisateur_courant
from app.main import app
from app.models import Archive, Journal, TachePreparation, Utilisateur
from app.services import stockage

ffmpeg_absent = pytest.mark.skipif(
    shutil.which("ffmpeg") is None, reason="ffmpeg est nécessaire pour ces tests"
)


class S3Simule:
    """Buckets en mémoire ; refuse d'écrire sur une clé existante avec If-None-Match."""

    def __init__(self) -> None:
        self.objets: dict[tuple[str, str], bytes] = {}

    def put_object(self, Bucket, Key, Body, IfNoneMatch=None, Metadata=None):
        if IfNoneMatch == "*" and (Bucket, Key) in self.objets:
            raise RuntimeError("PreconditionFailed : la clé existe déjà")
        donnees = Body.read() if hasattr(Body, "read") else Body
        self.objets[(Bucket, Key)] = donnees


class FileSimulee:
    def __init__(self) -> None:
        self.taches: list[tuple] = []

    def enqueue(self, *args, **kwargs):
        self.taches.append(args)


def _media(dossier: Path, *, video: bool = True, son: bool = True) -> Path:
    """Fichier MP4 d'une seconde (mire noire et/ou bip à 440 Hz)."""
    chemin = dossier / f"essai-{uuid.uuid4().hex[:6]}.mp4"
    entrees = []
    if video:
        entrees += ["-f", "lavfi", "-i", "color=c=black:s=64x64:d=1"]
    if son:
        entrees += ["-f", "lavfi", "-i", "sine=frequency=440:duration=1"]
    subprocess.run(
        ["ffmpeg", "-v", "error", "-y", *entrees, "-shortest", str(chemin)],
        check=True,
        capture_output=True,
    )
    return chemin


def _utilisateur(db: Session, role: str) -> Utilisateur:
    u = Utilisateur(
        email=f"{role}-{uuid.uuid4().hex[:8]}@exemple.org",
        nom=f"Compte {role}",
        organisation="Fonds Mémoire du Sud" if role == "archiveur" else None,
        role=role,
        mot_de_passe_hash="x",
    )
    db.add(u)
    db.flush()
    return u


@pytest.fixture
def s3(monkeypatch) -> S3Simule:
    faux = S3Simule()
    monkeypatch.setattr(stockage, "client", lambda: faux)
    monkeypatch.setattr(stockage, "_buckets_prets", lambda: True)
    return faux


@pytest.fixture
def file() -> FileSimulee:
    return FileSimulee()


@pytest.fixture
def connecte(db: Session, s3, file) -> Iterator:
    """`connecte(utilisateur)` renvoie un client authentifié comme cet utilisateur."""
    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[file_preparation] = lambda: file
    limiter.reset()

    def _client(utilisateur: Utilisateur) -> TestClient:
        app.dependency_overrides[utilisateur_courant] = lambda: utilisateur
        return TestClient(app)

    try:
        yield _client
    finally:
        app.dependency_overrides.clear()
        limiter.reset()


def _deposer(client: TestClient, chemin: Path, **champs):
    donnees = {
        "titre": "Médina de Tunis, 1990",
        "annee": "1990",
        "lieu": "Tunis, Tunisie",
        "langues": "derja, fr",
        "conditions_acceptees": "true",
        "droits_detenus": "true",
        "accord_personnes": "true",
    } | champs
    type_mime = "video/mp4" if chemin.suffix == ".mp4" else "text/plain"
    with chemin.open("rb") as f:
        return client.post(
            "/archives",
            data=donnees,
            files={"fichier": (chemin.name, f, type_mime)},
        )


# --- Dépôt ---------------------------------------------------------------------


@ffmpeg_absent
def test_depot_original_intact_et_empreinte(db, connecte, s3, file, tmp_path):
    archiveur = _utilisateur(db, "archiveur")
    media = _media(tmp_path)
    attendu = hashlib.sha256(media.read_bytes()).hexdigest()

    reponse = _deposer(connecte(archiveur), media)

    assert reponse.status_code == 201, reponse.text
    corps = reponse.json()
    assert corps["empreinte_sha256"] == attendu
    assert corps["statut"] == "en_preparation"
    assert corps["langues"] == ["derja", "fr"]
    assert 0.5 < corps["duree_s"] < 2

    archive = db.get(Archive, uuid.UUID(corps["id"]))
    # L'original est stocké octet pour octet, sous une clé UUID choisie par le serveur.
    assert s3.objets[("originaux", archive.cle_original)] == media.read_bytes()
    assert archive.cle_original != media.name
    assert archive.cle_original.endswith(".mp4")
    # La préparation est mise en file, et le dépôt écrit au journal.
    assert file.taches == [(TACHE_PREPARER, corps["id"])]
    ligne = db.query(Journal).filter_by(objet_id=corps["id"]).one()
    assert ligne.action == "archive.depot"
    assert ligne.details["empreinte_sha256"] == attendu
    # Hauteur de l'image, pour ne jamais proposer plus que l'original au téléchargement.
    assert ligne.details["hauteur_px"] == 64


@ffmpeg_absent
def test_options_enregistrees_et_seules_ces_etapes_prevues(db, connecte, tmp_path):
    archiveur = _utilisateur(db, "archiveur")
    options = {"sequences": False, "sous_titres": False, "titres": False, "prix": True}

    reponse = _deposer(
        connecte(archiveur), _media(tmp_path), options=json.dumps(options)
    )

    assert reponse.status_code == 201, reponse.text
    corps = reponse.json()
    assert corps["options_ia"]["sequences"] is False
    assert corps["options_ia"]["restauration"] is False  # décochée par défaut
    etapes = {
        t.etape
        for t in db.query(TachePreparation).filter_by(archive_id=uuid.UUID(corps["id"]))
    }
    assert etapes == {"verification", "audio", "transcription", "prix", "indexation"}


def test_createur_ne_peut_pas_deposer(db, connecte, tmp_path):
    createur = _utilisateur(db, "createur")
    faux = tmp_path / "film.mp4"
    faux.write_bytes(b"x")
    assert _deposer(connecte(createur), faux).status_code == 403


@pytest.mark.parametrize(
    ("nom", "contenu", "morceau_du_message"),
    [
        ("notes.txt", b"pas une video", "Format non accept"),
        ("faux.mp4", b"ceci est du texte, pas une video", "ni une vid"),
    ],
)
def test_fichier_ni_video_ni_audio_refuse(
    db, connecte, s3, tmp_path, nom, contenu, morceau_du_message
):
    chemin = tmp_path / nom
    chemin.write_bytes(contenu)
    reponse = _deposer(connecte(_utilisateur(db, "archiveur")), chemin)
    assert reponse.status_code == 422
    assert morceau_du_message in reponse.json()["detail"]
    assert s3.objets == {}  # rien n'est stocké


@ffmpeg_absent
def test_film_muet_accepte(db, connecte, tmp_path):
    """Une vidéo sans piste son (film muet) est une archive : elle est acceptée, que les
    sous-titres soient demandés ou non (ils sont facultatifs)."""
    options = {"sequences": True, "sous_titres": False, "titres": False, "prix": False}
    reponse = _deposer(
        connecte(_utilisateur(db, "archiveur")),
        _media(tmp_path, son=False),
        options=json.dumps(options),
    )
    assert reponse.status_code == 201, reponse.text
    assert reponse.json()["statut"] == "en_preparation"


@ffmpeg_absent
def test_conditions_obligatoires(db, connecte, tmp_path):
    reponse = _deposer(
        connecte(_utilisateur(db, "archiveur")),
        _media(tmp_path),
        conditions_acceptees="false",
    )
    assert reponse.status_code == 422


def test_trop_gros_refuse(db, connecte, tmp_path, monkeypatch):
    monkeypatch.setattr(stockage.settings, "taille_max_envoi_mo", 1)
    gros = tmp_path / "gros.mp4"
    gros.write_bytes(b"\0" * (1024 * 1024 + 1))
    reponse = _deposer(connecte(_utilisateur(db, "archiveur")), gros)
    assert reponse.status_code == 422
    assert "taille maximale" in reponse.json()["detail"]


# --- Écriture unique -------------------------------------------------------------


@ffmpeg_absent
def test_aucune_ecriture_sur_une_cle_existante(s3, tmp_path, monkeypatch):
    media = _media(tmp_path)
    verifie = stockage.FichierVerifie(media, ".mp4", 1, "0" * 64, 1.0)
    cle_fixe = uuid.UUID(int=1)
    monkeypatch.setattr(stockage.uuid, "uuid4", lambda: cle_fixe)

    stockage.deposer_original(verifie)
    with pytest.raises(RuntimeError, match="existe"):
        stockage.deposer_original(verifie)


# --- Lecture ---------------------------------------------------------------------


@ffmpeg_absent
def test_preparation_et_propriete(db, connecte, tmp_path):
    archiveur = _utilisateur(db, "archiveur")
    autre = _utilisateur(db, "archiveur")
    archive_id = _deposer(connecte(archiveur), _media(tmp_path)).json()["id"]

    tache = (
        db.query(TachePreparation)
        .filter_by(archive_id=uuid.UUID(archive_id), etape="verification")
        .one()
    )
    tache.statut, tache.progression = "terminee", 100
    db.flush()

    client = connecte(archiveur)
    preparation = client.get(f"/archives/{archive_id}/preparation").json()
    etapes = [e["etape"] for e in preparation["etapes"]]
    assert etapes == [
        "verification",
        "audio",
        "transcription",
        "decoupage",
        "sous_titres",
        "titres",
        "prix",
        "indexation",
    ]
    assert preparation["etapes"][0]["statut"] == "terminee"
    assert preparation["etapes"][0]["libelle"] == "Copie de sécurité vérifiée"
    assert preparation["progression"] == round(100 / 8)

    assert [a["id"] for a in client.get("/archives").json()] == [archive_id]

    # Un autre archiveur ne voit ni l'archive, ni sa préparation, ni sa liste.
    client_autre = connecte(autre)
    assert client_autre.get(f"/archives/{archive_id}").status_code == 404
    assert client_autre.get(f"/archives/{archive_id}/preparation").status_code == 404
    assert client_autre.get("/archives").json() == []


def test_mes_archives_recherche(db, connecte):
    archiveur = _utilisateur(db, "archiveur")
    client = connecte(archiveur)

    a1 = Archive(
        proprietaire_id=archiveur.id,
        titre="Marché central de Tunis",
        lieu="Tunis",
        cle_original="mock1",
        empreinte_sha256="0" * 64,
        statut="a_verifier",
    )
    a2 = Archive(
        proprietaire_id=archiveur.id,
        titre="Fête des moissons",
        lieu="Béja",
        cle_original="mock2",
        empreinte_sha256="1" * 64,
        statut="publiee",
    )
    db.add_all([a1, a2])
    db.commit()

    toutes = client.get("/archives").json()
    assert len(toutes) >= 2

    res1 = client.get("/archives?q=Tunis").json()
    assert any(a["id"] == str(a1.id) for a in res1)
    assert not any(a["id"] == str(a2.id) for a in res1)

    res2 = client.get("/archives?q=Béja").json()
    assert any(a["id"] == str(a2.id) for a in res2)
    assert not any(a["id"] == str(a1.id) for a in res2)

    res_vide = client.get("/archives?q=InexistantXYZ").json()
    assert res_vide == []


@ffmpeg_absent
@pytest.mark.parametrize(
    ("champ", "attendu"), [({}, True), ({"education_gratuite": "false"}, False)]
)
def test_education_gratuite_choisie_au_depot(db, connecte, tmp_path, champ, attendu):
    archiveur = _utilisateur(db, "archiveur")

    reponse = _deposer(connecte(archiveur), _media(tmp_path), **champ)

    assert reponse.status_code == 201, reponse.text
    assert reponse.json()["education_gratuite"] is attendu  # cochée par défaut
    assert (
        db.get(Archive, uuid.UUID(reponse.json()["id"])).education_gratuite is attendu
    )
    ligne = db.query(Journal).filter_by(objet_id=reponse.json()["id"]).one()
    assert ligne.details["education_gratuite"] is attendu
