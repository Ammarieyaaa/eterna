"""Enchaînement de la préparation (P-01) : étapes simulées, puis vraies étapes 1 et 2."""

import hashlib
import shutil
import subprocess
import uuid
from pathlib import Path

import pytest
from app.models import Archive, Journal, TachePreparation, Utilisateur
from app.services.preparation import OptionsIA, etapes_prevues

import taches
from taches import PAS_ENCORE, Contexte, EtapeIndisponible, executer


def _archive(db, etapes: list[str], **champs) -> Archive:
    archiveur = Utilisateur(
        email=f"archiveur-{uuid.uuid4().hex[:8]}@exemple.org",
        nom="Fonds Mémoire du Sud",
        role="archiveur",
        mot_de_passe_hash="x",
    )
    db.add(archiveur)
    db.flush()
    archive = Archive(
        proprietaire_id=archiveur.id,
        titre="Médina de Tunis, 1990",
        cle_original=champs.pop("cle_original", "original.mp4"),
        empreinte_sha256=champs.pop("empreinte_sha256", "0" * 64),
        statut="en_preparation",
        **champs,
    )
    db.add(archive)
    db.flush()
    db.add_all(TachePreparation(archive_id=archive.id, etape=e) for e in etapes)
    db.flush()
    return archive


def _statuts(db, archive) -> dict[str, tuple[str, int, str | None]]:
    return {
        t.etape: (t.statut, t.progression, t.message)
        for t in db.query(TachePreparation).filter_by(archive_id=archive.id)
    }


def _simulees(journal_appels: list[str], echec: str | None = None, absentes=()):
    def fabrique(nom):
        def etape(ctx):
            journal_appels.append(nom)
            if nom == echec:
                raise RuntimeError("disque plein")
            if nom in absentes:
                raise EtapeIndisponible
            return f"{nom} faite"

        return etape

    return {nom: fabrique(nom) for nom in taches.ETAPES_EXECUTABLES}


def test_seules_les_etapes_prevues_tournent_dans_l_ordre(db):
    prevues = etapes_prevues(
        OptionsIA(sequences=False, titres=False, sous_titres=False)
    )
    archive = _archive(db, prevues)
    appels: list[str] = []

    assert executer(db, archive.id, _simulees(appels)) == "a_verifier"

    assert appels == ["verification", "audio", "transcription", "prix", "indexation"]
    assert all(
        s == ("terminee", 100, f"{e} faite") for e, s in _statuts(db, archive).items()
    )
    ligne = db.query(Journal).filter_by(objet_id=str(archive.id)).one()
    assert ligne.action == "archive.preparee"


def test_une_etape_en_erreur_n_efface_rien(db):
    archive = _archive(db, ["verification", "audio", "transcription", "indexation"])
    appels: list[str] = []

    statut = executer(db, archive.id, _simulees(appels, echec="transcription"))

    assert statut == "en_preparation"  # pas « à vérifier »
    assert appels == ["verification", "audio", "transcription"]
    statuts = _statuts(db, archive)
    assert statuts["verification"][0] == "terminee"
    assert statuts["audio"][0] == "terminee"
    assert statuts["transcription"][0] == "echouee"
    assert "disque plein" in statuts["transcription"][2]
    assert statuts["indexation"][0] == "en_attente"


def test_relance_reprend_apres_les_etapes_faites(db):
    archive = _archive(db, ["verification", "audio", "transcription", "indexation"])
    executer(db, archive.id, _simulees([], echec="transcription"))

    appels: list[str] = []
    assert executer(db, archive.id, _simulees(appels)) == "a_verifier"
    # Vérification et son sont refaits (fichiers de travail), le reste reprend.
    assert appels == ["verification", "audio", "transcription", "indexation"]


def test_etape_pas_encore_ecrite_passee_sans_erreur(db):
    archive = _archive(db, ["verification", "sous_titres", "indexation"])
    appels: list[str] = []

    statut = executer(db, archive.id, _simulees(appels, absentes={"sous_titres"}))

    assert statut == "a_verifier"
    assert appels == ["verification", "sous_titres", "indexation"]
    assert _statuts(db, archive)["sous_titres"] == ("en_attente", 0, PAS_ENCORE)


# --- Vraies étapes : vérification de l'original et extraction du son -------------


ffmpeg_absent = pytest.mark.skipif(
    shutil.which("ffmpeg") is None, reason="ffmpeg est nécessaire pour ce test"
)


@pytest.fixture
def original(tmp_path) -> Path:
    chemin = tmp_path / "source.mp4"
    if shutil.which("ffmpeg"):
        subprocess.run(
            [
                "ffmpeg",
                "-v",
                "error",
                "-y",
                "-f",
                "lavfi",
                "-i",
                "color=c=black:s=64x64:d=1",
                "-f",
                "lavfi",
                "-i",
                "sine=frequency=440:duration=1",
                "-shortest",
                str(chemin),
            ],
            check=True,
            capture_output=True,
        )
    return chemin


@ffmpeg_absent
def test_verification_puis_audio_16khz_mono(db, original, tmp_path, monkeypatch):
    derives: dict[str, bytes] = {}
    monkeypatch.setattr(
        taches.stockage,
        "telecharger",
        lambda cle, destination: Path(shutil.copy(original, destination)),
    )
    monkeypatch.setattr(
        taches.stockage,
        "deposer_derive",
        lambda chemin, cle: derives.setdefault(cle, chemin.read_bytes()) and cle,
    )
    archive = _archive(
        db, [], empreinte_sha256=hashlib.sha256(original.read_bytes()).hexdigest()
    )
    ctx = Contexte(db=db, archive=archive, dossier=tmp_path)

    assert "identique" in taches.etape_verification(ctx)
    taches.etape_audio(ctx)

    sortie = subprocess.run(
        [
            "ffprobe",
            "-v",
            "error",
            "-show_entries",
            "stream=sample_rate,channels",
            "-of",
            "csv=p=0",
            str(ctx.audio),
        ],
        capture_output=True,
        text=True,
        check=True,
    ).stdout.strip()
    assert sortie == "16000,1"
    assert f"archives/{archive.id}/audio.wav" in derives
    # L'original n'a pas bougé.
    assert hashlib.sha256(original.read_bytes()).hexdigest() == archive.empreinte_sha256


@ffmpeg_absent
def test_film_muet_donne_un_silence_de_meme_duree(db, tmp_path, monkeypatch):
    """Une archive sans piste son (film muet) ne fait pas échouer la préparation."""
    muet = tmp_path / "muet.mp4"
    subprocess.run(
        [
            "ffmpeg",
            "-v",
            "error",
            "-y",
            "-f",
            "lavfi",
            "-i",
            "color=c=black:s=64x64:d=2",
            str(muet),
        ],
        check=True,
        capture_output=True,
    )
    monkeypatch.setattr(taches.stockage, "deposer_derive", lambda chemin, cle: cle)
    archive = _archive(db, [])
    ctx = Contexte(db=db, archive=archive, dossier=tmp_path, original=muet)

    assert "Aucune piste son" in taches.etape_audio(ctx)

    sortie = subprocess.run(
        [
            "ffprobe",
            "-v",
            "error",
            "-show_entries",
            "stream=sample_rate,channels:format=duration",
            "-of",
            "csv=p=0",
            str(ctx.audio),
        ],
        capture_output=True,
        text=True,
        check=True,
    ).stdout.split()
    assert sortie[0] == "16000,1"
    assert abs(float(sortie[1]) - 2.0) < 0.1


@ffmpeg_absent
def test_original_modifie_detecte(db, original, tmp_path, monkeypatch):
    monkeypatch.setattr(
        taches.stockage,
        "telecharger",
        lambda cle, destination: Path(shutil.copy(original, destination)),
    )
    archive = _archive(db, [], empreinte_sha256="f" * 64)
    ctx = Contexte(db=db, archive=archive, dossier=tmp_path)
    with pytest.raises(RuntimeError, match="empreinte"):
        taches.etape_verification(ctx)


# --- M-03 : mesure CodeCarbon -------------------------------------------------------


def test_preparer_archive_sans_codecarbon(db, monkeypatch):
    """preparer_archive ne plante pas si codecarbon n'est pas installé (import-guard)."""
    import builtins

    _import_original = builtins.__import__

    def _import_sans_codecarbon(name, *args, **kwargs):
        if name == "codecarbon":
            raise ImportError("simulé absent")
        return _import_original(name, *args, **kwargs)

    # Patch SessionLocal pour ne pas avoir besoin de base réelle.
    archive_id = str(uuid.uuid4())
    monkeypatch.setattr(builtins, "__import__", _import_sans_codecarbon)
    monkeypatch.setattr(
        taches,
        "executer",
        lambda db, aid: "a_verifier",
    )

    class _SessionCtx:
        def __enter__(self):
            return db

        def __exit__(self, *a):
            pass

    monkeypatch.setattr(taches, "SessionLocal", lambda: _SessionCtx())

    resultat = taches.preparer_archive(archive_id)
    assert resultat == "a_verifier"


def test_journaliser_mesure_format(capsys):
    """_journaliser_mesure écrit un JSON valide sans lever d'exception."""
    import json
    import logging

    logger = logging.getLogger("eterna.mesure")
    logger.setLevel(logging.INFO)
    handler = logging.StreamHandler()
    logger.addHandler(handler)

    taches._journaliser_mesure("abc-123", 42.5, 0.00123, 0.000456)

    captured = capsys.readouterr()
    donnees = json.loads(captured.err)
    assert donnees["archive_id"] == "abc-123"
    assert donnees["duree_s"] == 42.5
    assert donnees["kwh"] == 0.00123
    logger.removeHandler(handler)


def test_journaliser_duree_etape_format(capsys):
    """Le temps de chaque étape sort en JSON (M-03 : temps par étape)."""
    import json
    import logging

    logger = logging.getLogger("eterna.mesure")
    logger.setLevel(logging.INFO)
    handler = logging.StreamHandler()
    logger.addHandler(handler)
    try:
        taches._journaliser_duree_etape("abc-123", "transcription", 12.345)
        donnees = json.loads(capsys.readouterr().err)
        assert donnees == {
            "archive_id": "abc-123",
            "etape": "transcription",
            "duree_s": 12.35,
        }
    finally:
        logger.removeHandler(handler)


def test_les_lignes_de_mesure_sortent_dans_les_logs_du_worker():
    """M-03 : sans gestionnaire, les lignes INFO seraient perdues sous RQ."""
    import logging

    logger = logging.getLogger("eterna.mesure")
    for gestionnaire in list(logger.handlers):
        logger.removeHandler(gestionnaire)
    assert taches._logger_mesure() is logger
    assert logger.handlers
    assert logger.isEnabledFor(logging.INFO)
