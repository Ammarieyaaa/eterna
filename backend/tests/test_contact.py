"""« Nous écrire » : message public, lu et traité par l'équipe (journal)."""

import uuid

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select

from app.core.db import get_db
from app.core.security import utilisateur_courant
from app.main import app
from app.models import Journal, MessageContact, Utilisateur


def _utilisateur(db, role) -> Utilisateur:
    u = Utilisateur(
        email=f"{role}-{uuid.uuid4().hex[:8]}@exemple.org",
        nom=f"{role} test",
        role=role,
        mot_de_passe_hash="x",
    )
    db.add(u)
    db.flush()
    return u


@pytest.fixture
def client(db):
    app.dependency_overrides[get_db] = lambda: db
    try:
        yield TestClient(app)
    finally:
        app.dependency_overrides.clear()


MESSAGE = {
    "nom": "Leïla",
    "email": "leila@exemple.org",
    "sujet": "archives",
    "message": "Bonjour, je garde les films de mariage de ma famille.",
}


def test_un_visiteur_ecrit_sans_compte(client, db):
    reponse = client.post("/contact", json=MESSAGE)
    assert reponse.status_code == 201
    message = db.get(MessageContact, uuid.UUID(reponse.json()["id"]))
    assert (message.nom, message.statut) == ("Leïla", "nouveau")


@pytest.mark.parametrize(
    "corps",
    [
        {**MESSAGE, "email": "pas-une-adresse"},
        {**MESSAGE, "message": "court"},
        {**MESSAGE, "sujet": "inconnu"},
        {**MESSAGE, "nom": ""},
    ],
)
def test_message_invalide_refuse(client, corps):
    assert client.post("/contact", json=corps).status_code == 422


def test_seule_l_equipe_lit_et_traite_les_messages(client, db):
    identifiant = client.post("/contact", json=MESSAGE).json()["id"]
    createur = _utilisateur(db, "createur")
    app.dependency_overrides[utilisateur_courant] = lambda: createur
    assert client.get("/admin/messages").status_code == 403

    admin = _utilisateur(db, "admin")
    app.dependency_overrides[utilisateur_courant] = lambda: admin
    assert client.get("/admin/resume").json()["en_attente"]["messages"] >= 1
    liste = client.get("/admin/messages").json()
    assert liste[0]["statut"] == "nouveau"
    traite = client.post(f"/admin/messages/{identifiant}/traite").json()
    assert traite["statut"] == "traite"
    ligne = db.scalars(
        select(Journal).where(Journal.action == "contact.traite")
    ).first()
    assert ligne is not None and ligne.acteur == str(admin.id)
