"""Restauration FFmpeg : traitements classiques, couche à part, original intact."""

import shutil
import subprocess
import uuid
from pathlib import Path

import pytest
from app.models import Archive, Journal, Utilisateur
from sqlalchemy import select

from pipelines import restauration


def test_aucun_traitement_generatif():
    filtres = " ".join(
        f for f, _ in restauration.FILTRES_IMAGE + restauration.FILTRES_SON
    )
    for interdit in ("sr=", "dnn", "upscale", "interpolate"):
        assert interdit not in filtres
    assert len(restauration.traitements()) == 5


@pytest.mark.skipif(shutil.which("ffmpeg") is None, reason="ffmpeg absent")
def test_restaurer_produit_une_copie_et_garde_l_original(db, tmp_path, monkeypatch):
    original = tmp_path / "original.mp4"
    subprocess.run(
        [
            "ffmpeg",
            "-v",
            "error",
            "-f",
            "lavfi",
            "-i",
            "testsrc=duration=2:size=160x120:rate=10",
            "-f",
            "lavfi",
            "-i",
            "sine=duration=2",
            "-shortest",
            "-c:v",
            "libx264",
            "-c:a",
            "aac",
            str(original),
        ],
        check=True,
    )
    avant = original.read_bytes()
    deposes = {}
    monkeypatch.setattr(
        restauration.stockage,
        "deposer_derive",
        lambda chemin, cle: (
            deposes.setdefault(cle, Path(chemin).stat().st_size) and cle
        ),
    )
    archiveur = Utilisateur(
        email=f"a-{uuid.uuid4().hex[:6]}@exemple.org",
        nom="A",
        role="archiveur",
        mot_de_passe_hash="x",
    )
    db.add(archiveur)
    db.flush()
    archive = Archive(
        proprietaire_id=archiveur.id,
        titre="T",
        langues=["fr"],
        cle_original="o.mp4",
        empreinte_sha256="0" * 64,
        statut="en_preparation",
    )
    db.add(archive)
    db.flush()

    cle = restauration.restaurer_archive(db, archive, original, tmp_path)

    assert cle == f"restaurations/{archive.id}/restauree.mp4"
    assert deposes[cle] > 1000
    assert original.read_bytes() == avant  # règle 2
    assert archive.cle_restauree == cle and len(archive.traitements_restauration) == 5
    ligne = db.scalars(select(Journal).where(Journal.action == "restauration")).first()
    assert ligne.details["original_modifie"] is False
