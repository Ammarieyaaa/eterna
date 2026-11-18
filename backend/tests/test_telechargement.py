"""P-10 · Téléchargement en haute qualité : droits, options, file de tâches, découpe ffmpeg."""

import shutil
import subprocess
import uuid
from datetime import timedelta
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from test_recherche import publier  # même dossier (rootdir des tests)

from app.api import telechargement as api_telechargement
from app.core.db import get_db
from app.core.security import utilisateur_courant
from app.main import app
from app.models import Archive, Journal, Licence, SousTitre, Utilisateur
from app.models.base import maintenant_utc
from app.services import stockage
from app.services import telechargement as svc


def _createur(db) -> Utilisateur:
    u = Utilisateur(
        email=f"c-{uuid.uuid4().hex[:8]}@exemple.org",
        nom="Nadia",
        role="createur",
        mot_de_passe_hash="x",
    )
    db.add(u)
    db.flush()
    return u


def _licence(db, sequence, createur, statut="active", fin=None) -> Licence:
    licence = Licence(
        numero=f"ETR-2026-{uuid.uuid4().int % 100000:05d}",
        sequence_id=sequence.id,
        createur_id=createur.id,
        usage="documentaire",
        statut=statut,
        prix_millimes=40000,
        part_archiveur_millimes=28000,
        part_eterna_millimes=12000,
        territoire="monde entier",
        debut=maintenant_utc() - timedelta(days=30),
        fin=fin,
    )
    db.add(licence)
    db.flush()
    return licence


class FauteFile:
    def __init__(self):
        self.taches = []

    def enqueue(self, nom, *args, **_):
        self.taches.append((nom, args))
        return type("Tache", (), {"id": "tache-1"})()


class FausseTache:
    def __init__(self, statut, resultat=None, args=None):
        self._statut, self.result, self.args = statut, resultat, args or []

    def get_status(self):
        return self._statut


@pytest.fixture
def connecte(db):
    file = FauteFile()
    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[api_telechargement.file_telechargement] = lambda: file

    def _client(utilisateur, tache=None):
        app.dependency_overrides[utilisateur_courant] = lambda: utilisateur
        if tache is not None:
            app.dependency_overrides[api_telechargement.lire_tache] = lambda: (
                lambda _id: tache
            )
        client = TestClient(app)
        client.file = file
        return client

    try:
        yield _client
    finally:
        app.dependency_overrides.clear()


@pytest.mark.parametrize(
    ("statut", "fin", "raison"),
    [
        ("suspendue", None, "suspendue"),
        ("en_attente", None, "pas encore active"),
        ("active", maintenant_utc() - timedelta(days=1), "expiré"),
    ],
)
def test_sans_droit_403_avec_la_raison(db, connecte, statut, fin, raison):
    createur = _createur(db)
    licence = _licence(db, publier(db, ["Le marché"]), createur, statut=statut, fin=fin)
    client = connecte(createur)
    r = client.get(f"/licences/{licence.id}/telechargement/options")
    assert r.status_code == 403
    assert raison in r.json()["detail"]
    assert (
        client.post(f"/licences/{licence.id}/telechargement", json={}).status_code
        == 403
    )


def test_licence_d_un_autre_404(db, connecte):
    licence = _licence(db, publier(db, ["La neige"]), _createur(db))
    assert (
        connecte(_createur(db))
        .get(f"/licences/{licence.id}/telechargement/options")
        .status_code
        == 404
    )


def test_options_qualites_et_seulement_les_sous_titres_relus(db, connecte):
    createur = _createur(db)
    sequence = publier(db, ["Un carnaval"])
    db.add_all(
        [
            SousTitre(
                sequence_id=sequence.id,
                langue="fr",
                debut_s=0,
                fin_s=2,
                texte="Relu",
                relu=True,
            ),
            SousTitre(
                sequence_id=sequence.id,
                langue="en",
                debut_s=0,
                fin_s=2,
                texte="Not read",
                relu=False,
            ),
        ]
    )
    db.flush()
    licence = _licence(db, sequence, createur)
    d = connecte(createur).get(f"/licences/{licence.id}/telechargement/options").json()
    assert [q["qualite"] for q in d["qualites"]] == ["originale", "1080p", "720p"]
    assert d["sous_titres"]["langues"] == ["fr"]
    assert d["restauration_disponible"] is False


def test_demande_mise_en_file_et_journal(db, connecte):
    createur = _createur(db)
    licence = _licence(db, publier(db, ["Des chants"]), createur)
    client = connecte(createur)
    assert (
        client.post(
            f"/licences/{licence.id}/telechargement", json={"sous_titres": "incrustes"}
        ).status_code
        == 422
    )
    r = client.post(
        f"/licences/{licence.id}/telechargement",
        json={"qualite": "720p", "sous_titres": "fichier", "langue": "fr"},
    )
    assert r.status_code == 202
    assert client.file.taches[0][0] == api_telechargement.TACHE_TELECHARGEMENT
    assert client.file.taches[0][1][0] == str(licence.id)
    ligne = db.scalar(
        select(Journal).where(
            Journal.action == "licence.telechargement",
            Journal.objet_id == str(licence.id),
        )
    )
    assert ligne.details["qualite"] == "720p"


def test_suivi_lien_signe_quand_pret(db, connecte, monkeypatch):
    monkeypatch.setattr(
        stockage,
        "lien_signe",
        lambda cle, bucket=None, nom_fichier=None: f"https://signe/{cle}",
    )
    createur = _createur(db)
    licence = _licence(db, publier(db, ["Radio"]), createur)
    pret = FausseTache(
        "finished", {"video": "telechargements/x/s.mp4"}, [str(licence.id)]
    )
    r = (
        connecte(createur, pret)
        .get(f"/licences/{licence.id}/telechargement/tache-1")
        .json()
    )
    assert r == {
        "statut": "pret",
        "liens": {"video": "https://signe/telechargements/x/s.mp4"},
        "expire_dans_s": 300,
    }
    # Le vrai statut de rq est une énumération (JobStatus), pas une chaîne.
    from rq.job import JobStatus

    pret_rq = FausseTache(
        JobStatus.FINISHED, {"video": "telechargements/x/s.mp4"}, [str(licence.id)]
    )
    assert (
        connecte(createur, pret_rq)
        .get(f"/licences/{licence.id}/telechargement/tache-1")
        .json()["statut"]
        == "pret"
    )
    echec = FausseTache("failed", None, [str(licence.id)])
    assert (
        connecte(createur, echec)
        .get(f"/licences/{licence.id}/telechargement/tache-1")
        .json()["statut"]
        == "echec"
    )
    autre = FausseTache("finished", {"video": "v"}, [str(uuid.uuid4())])
    assert (
        connecte(createur, autre)
        .get(f"/licences/{licence.id}/telechargement/tache-1")
        .status_code
        == 404
    )


def test_commande_ffmpeg_sans_reencodage_ou_avec():
    src, out = Path("o.mp4"), Path("s.mp4")
    copie = svc.commande_ffmpeg(src, out, 10, 40, "originale", None)
    assert (
        copie[copie.index("-ss") + 1] == "10.000" and "-c" in copie and "copy" in copie
    )
    hd = svc.commande_ffmpeg(src, out, 10, 40, "720p", Path("st.srt"))
    assert "scale=-2:'min(ih,720)',subtitles=st.srt" in hd and "libx264" in hd


def test_bornes_avec_marge_et_srt_recale(db):
    sequence = publier(db, ["Fête"])
    sequence.debut_s, sequence.fin_s = 3.0, 30.0
    assert svc.bornes(sequence, 32.0, marge=True) == (0.0, 32.0)
    assert svc.bornes(sequence, 100.0, marge=False) == (3.0, 30.0)
    ligne = SousTitre(
        sequence_id=sequence.id,
        langue="fr",
        debut_s=10.0,
        fin_s=12.5,
        texte=" Bonjour ",
    )
    assert svc.srt([ligne], 3.0, 30.0) == "1\n00:00:07,000 --> 00:00:09,500\nBonjour\n"


@pytest.mark.skipif(shutil.which("ffmpeg") is None, reason="ffmpeg absent")
def test_produire_decoupe_depuis_une_copie_de_l_original(db, tmp_path, monkeypatch):
    original = tmp_path / "original-source.mp4"
    subprocess.run(
        [
            "ffmpeg",
            "-loglevel",
            "error",
            "-y",
            "-f",
            "lavfi",
            "-i",
            "testsrc2=size=320x240:rate=10",
            "-t",
            "12",
            "-c:v",
            "libx264",
            "-pix_fmt",
            "yuv420p",
            str(original),
        ],
        check=True,
    )
    empreinte = stockage.sha256_fichier(original)
    deposes = {}
    monkeypatch.setattr(
        stockage,
        "telecharger",
        lambda cle, dest, bucket=None: Path(shutil.copy(original, dest)),
    )
    monkeypatch.setattr(
        stockage,
        "deposer_derive",
        lambda chemin, cle: (
            deposes.setdefault(
                cle, Path(shutil.copy(chemin, tmp_path / Path(cle).name))
            )
            and cle
        ),
    )
    sequence = publier(db, ["Le marché"])
    sequence.debut_s, sequence.fin_s = 2.0, 6.0
    db.get(Archive, sequence.archive_id).duree_s = 12.0
    licence = _licence(db, sequence, _createur(db))
    travail = tmp_path / "travail"
    travail.mkdir()

    cles = svc.produire(db, licence.id, svc.Choix(qualite="originale"), travail)

    fichier = deposes[cles["video"]]
    duree = float(
        subprocess.run(
            [
                "ffprobe",
                "-v",
                "error",
                "-show_entries",
                "format=duration",
                "-of",
                "csv=p=0",
                str(fichier),
            ],
            capture_output=True,
            text=True,
            check=True,
        ).stdout
    )
    assert 3.0 <= duree <= 5.5
    assert cles["video"].startswith(f"telechargements/{licence.id}/")
    assert stockage.sha256_fichier(original) == empreinte  # l'original n'a pas changé


# --- Jamais au-dessus de la qualité de l'original ----------------------------------


def _depot(db, sequence, **details):
    """Ligne de journal du dépôt (P-01), d'où viennent taille et hauteur de l'image."""
    archive = db.get(Archive, sequence.archive_id)
    archive.duree_s = 60.0
    db.add(
        Journal(
            horodatage=maintenant_utc(),
            acteur="test",
            action="archive.depot",
            objet_type="archive",
            objet_id=str(archive.id),
            details={"taille_octets": 1_200_000, **details},
            empreinte_precedente="0" * 64,
            empreinte=uuid.uuid4().hex * 2,
        )
    )
    db.flush()


def test_qualites_proposees_selon_la_hauteur_de_l_original():
    assert svc.qualites_proposees(360) == []
    assert svc.qualites_proposees(720) == []
    assert svc.qualites_proposees(1080) == ["720p"]
    assert svc.qualites_proposees(2160) == ["1080p", "720p"]
    assert svc.qualites_proposees(None) == ["1080p", "720p"]  # dépôt ancien


def test_source_en_360p_pas_de_hd_et_taille_realiste(db, connecte):
    createur = _createur(db)
    sequence = publier(db, ["Un carnaval"])
    _depot(db, sequence, hauteur_px=360)
    licence = _licence(db, sequence, createur)

    d = connecte(createur).get(f"/licences/{licence.id}/telechargement/options").json()

    assert [q["qualite"] for q in d["qualites"]] == ["originale"]
    # 1,2 Mo pour 60 s d'archive : la séquence de 5 s fait environ 100 ko.
    assert d["qualites"][0]["taille_estimee_octets"] == 100_000


def test_source_en_4k_taille_reduite_jamais_plus_lourde_que_l_original(db, connecte):
    createur = _createur(db)
    sequence = publier(db, ["Un carnaval"])
    _depot(db, sequence, hauteur_px=2160)
    licence = _licence(db, sequence, createur)

    d = connecte(createur).get(f"/licences/{licence.id}/telechargement/options").json()

    tailles = {q["qualite"]: q["taille_estimee_octets"] for q in d["qualites"]}
    assert list(tailles) == ["originale", "1080p", "720p"]
    # Débit de l'original (20 ko/s) plus bas que le débit supposé : on garde le sien.
    assert tailles["1080p"] == tailles["720p"] == tailles["originale"] == 100_000


@pytest.mark.skipif(shutil.which("ffmpeg") is None, reason="ffmpeg nécessaire")
def test_ffmpeg_n_agrandit_jamais(tmp_path):
    source = tmp_path / "source.mp4"
    subprocess.run(
        [
            "ffmpeg",
            "-v",
            "error",
            "-y",
            "-f",
            "lavfi",
            "-i",
            "color=c=black:s=640x360:d=1",
            "-f",
            "lavfi",
            "-i",
            "sine=frequency=440:duration=1",
            "-shortest",
            str(source),
        ],
        check=True,
        capture_output=True,
    )
    for qualite, attendu in (("1080p", "640x360"), ("720p", "640x360")):
        sortie = tmp_path / f"{qualite}.mp4"
        subprocess.run(
            svc.commande_ffmpeg(source, sortie, 0, 1, qualite, None),
            check=True,
            capture_output=True,
        )
        taille = subprocess.run(
            [
                "ffprobe",
                "-v",
                "error",
                "-select_streams",
                "v:0",
                "-show_entries",
                "stream=width,height",
                "-of",
                "csv=s=x:p=0",
                str(sortie),
            ],
            capture_output=True,
            text=True,
            check=True,
        ).stdout.strip()
        assert taille == attendu, qualite
