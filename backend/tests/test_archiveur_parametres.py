"""C13 et C4 : paramètres de l'archiveur, retrait de toutes ses archives, relance."""

import uuid

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select

from app.api.archives import TACHE_PREPARER, file_preparation
from app.core.db import get_db
from app.core.security import hacher_mot_de_passe, utilisateur_courant
from app.main import app
from app.models import (
    Archive,
    Journal,
    Licence,
    Sequence,
    TachePreparation,
    Utilisateur,
)

MDP = "mot-de-passe-archiveur"


class FileFactice:
    def __init__(self):
        self.taches = []

    def enqueue(self, nom, *args, **kwargs):
        self.taches.append((nom, args))


def _utilisateur(db, role="archiveur") -> Utilisateur:
    u = Utilisateur(
        email=f"{role}-{uuid.uuid4().hex[:8]}@exemple.org",
        nom="Amel Haddad",
        role=role,
        organisation="Fonds Mémoire du Sud",
        mot_de_passe_hash=hacher_mot_de_passe(MDP),
    )
    db.add(u)
    db.flush()
    return u


def _archive(db, proprietaire, statut="publiee") -> Archive:
    a = Archive(
        proprietaire_id=proprietaire.id,
        titre="Médina de Tunis, 1990",
        langues=["fr"],
        cle_original="o.mp4",
        empreinte_sha256="0" * 64,
        statut=statut,
    )
    db.add(a)
    db.flush()
    return a


@pytest.fixture
def client(db):
    app.dependency_overrides[get_db] = lambda: db
    file = FileFactice()
    app.dependency_overrides[file_preparation] = lambda: file
    try:
        yield TestClient(app), file
    finally:
        app.dependency_overrides.clear()


def _en_tant_que(utilisateur):
    app.dependency_overrides[utilisateur_courant] = lambda: utilisateur


def test_le_rib_ne_sort_jamais_en_entier(client, db):
    http, _ = client
    u = _utilisateur(db)
    _en_tant_que(u)
    reponse = http.patch(
        "/archiveur/parametres",
        json={
            "rib": "08 006 0123456789012 34",
            "frequence_virement": "trimestriel",
            "mot_de_passe": MDP,
        },
    )
    assert reponse.status_code == 200
    corps = reponse.json()
    assert corps["rib_fin"] == "1234"
    assert "08006" not in reponse.text
    assert corps["frequence_virement"] == "trimestriel"
    assert u.rib == "08006012345678901234"


@pytest.mark.parametrize(
    "rib", ["123", "FR7612345678901234567890123", "abcdefghijklmnopqrst"]
)
def test_rib_invalide_refuse(client, db, rib):
    http, _ = client
    _en_tant_que(_utilisateur(db))
    assert http.patch("/archiveur/parametres", json={"rib": rib}).status_code == 422


@pytest.mark.parametrize("mot_de_passe", [None, "pas-le-bon"])
def test_rib_exige_le_mot_de_passe(client, db, mot_de_passe):
    http, _ = client
    u = _utilisateur(db)
    _en_tant_que(u)
    corps = {"rib": "08006012345678901234", "mot_de_passe": mot_de_passe}
    assert http.patch("/archiveur/parametres", json=corps).status_code == 400
    assert u.rib is None


def test_un_createur_n_a_pas_de_parametres_d_archiveur(client, db):
    http, _ = client
    _en_tant_que(_utilisateur(db, "createur"))
    assert http.get("/archiveur/parametres").status_code == 403


def test_retirer_toutes_mes_archives(client, db):
    http, _ = client
    u = _utilisateur(db)
    archive = _archive(db, u)
    sequence = Sequence(
        archive_id=archive.id, numero=1, debut_s=0, fin_s=30, statut="publiee"
    )
    db.add(sequence)
    db.flush()
    autre = _archive(db, _utilisateur(db))  # celle d'un autre archiveur
    _en_tant_que(u)

    assert (
        http.post("/archiveur/retirer-tout", json={"mot_de_passe": "faux"}).status_code
        == 400
    )
    reponse = http.post("/archiveur/retirer-tout", json={"mot_de_passe": MDP})
    assert reponse.json() == {"archives_retirees": 1}
    assert archive.statut == "bloquee" and sequence.statut == "bloquee"
    assert autre.statut == "publiee"
    assert db.scalars(
        select(Journal).where(Journal.action == "archive.retiree_par_archiveur")
    ).first()
    # Les licences déjà vendues ne sont pas touchées.
    assert (
        db.scalars(select(Licence).where(Licence.statut == "annulee")).first() is None
    )


def test_relancer_une_preparation_echouee(client, db):
    http, file = client
    u = _utilisateur(db)
    archive = _archive(db, u, statut="en_preparation")
    db.add_all(
        [
            TachePreparation(archive_id=archive.id, etape="audio", statut="terminee"),
            TachePreparation(
                archive_id=archive.id,
                etape="transcription",
                statut="echouee",
                message="Transcription : échec (modèle absent).",
            ),
        ]
    )
    db.flush()
    _en_tant_que(u)
    reponse = http.post(f"/archives/{archive.id}/relancer")
    assert reponse.status_code == 200
    etapes = {e["etape"]: e["statut"] for e in reponse.json()["etapes"]}
    assert etapes == {"audio": "terminee", "transcription": "en_attente"}
    assert file.taches == [(TACHE_PREPARER, (str(archive.id),))]
    # Rien à relancer : 409, et la file n'est pas sollicitée une deuxième fois.
    assert http.post(f"/archives/{archive.id}/relancer").status_code == 409
    assert len(file.taches) == 1


def test_seul_le_proprietaire_relance(client, db):
    http, _ = client
    archive = _archive(db, _utilisateur(db), statut="en_preparation")
    _en_tant_que(_utilisateur(db))
    assert http.post(f"/archives/{archive.id}/relancer").status_code in (403, 404)


def test_document_de_verification_html_deguise_refuse(client, db, monkeypatch):
    """Audit SEC-01 : le type annoncé ne suffit pas, on lit les premiers octets."""
    from app.services import stockage

    deposes = []
    monkeypatch.setattr(
        stockage,
        "deposer_document",
        lambda *a, **k: deposes.append(a) or "pieces/x.pdf",
    )
    http, _ = client
    u = _utilisateur(db)
    _en_tant_que(u)
    piege = ("x.html", b"<script>alert(1)</script>", "application/pdf")
    reponse = http.post("/archiveur/document", files={"document": piege})
    assert reponse.status_code == 415
    assert deposes == []

    pdf = ("statuts.pdf", b"%PDF-1.7 statuts", "application/pdf")
    assert http.post("/archiveur/document", files={"document": pdf}).status_code == 200
    assert len(deposes) == 1
