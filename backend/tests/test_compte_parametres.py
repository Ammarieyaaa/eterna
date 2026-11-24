"""Paramètres du compte et « Mot de passe oublié » : sécurité et comportement."""

import logging
import re
import uuid

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select

from app.core.db import get_db
from app.core.security import (
    creer_session,
    hacher_mot_de_passe,
    verifier_mot_de_passe,
)
from app.main import app
from app.models import Archive, Journal, Session, Utilisateur

MDP = "ancien-mot-de-passe"


def _compte(db, role="createur") -> Utilisateur:
    u = Utilisateur(
        email=f"{role}-{uuid.uuid4().hex[:8]}@exemple.org",
        nom="Nadia Benali",
        role=role,
        organisation="Fonds" if role == "archiveur" else None,
        mot_de_passe_hash=hacher_mot_de_passe(MDP),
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


def _connecter(client, db, utilisateur) -> str:
    _, jeton = creer_session(db, utilisateur.id)
    client.cookies.set("eterna_session", jeton)
    return jeton


def _lien(caplog) -> str:
    message = next(
        r.getMessage() for r in caplog.records if r.name == "eterna.courriel"
    )
    return re.search(r"jeton=(\S+)", message).group(1)


def test_mot_de_passe_oublie_meme_reponse_compte_ou_non(client, db, caplog):
    u = _compte(db)
    with caplog.at_level(logging.WARNING, logger="eterna.courriel"):
        existant = client.post("/comptes/mot-de-passe-oublie", json={"email": u.email})
        inconnu = client.post(
            "/comptes/mot-de-passe-oublie", json={"email": "personne@exemple.org"}
        )
    assert existant.status_code == inconnu.status_code == 202
    # Même réponse pour les deux : `par_courriel` est un réglage du serveur, pas du compte.
    assert (
        existant.json() == inconnu.json() == {"statut": "envoye", "par_courriel": False}
    )
    # Le lien n'est jamais renvoyé au navigateur, seulement aux journaux du serveur.
    assert "jeton" not in existant.text
    assert len([r for r in caplog.records if r.name == "eterna.courriel"]) == 1


def test_reinitialisation_usage_unique_et_sessions_fermees(client, db, caplog):
    u = _compte(db)
    _, autre_session = creer_session(db, u.id)
    with caplog.at_level(logging.WARNING, logger="eterna.courriel"):
        client.post("/comptes/mot-de-passe-oublie", json={"email": u.email})
    jeton = _lien(caplog)
    ok = client.post(
        "/comptes/mot-de-passe/reinitialiser",
        json={"jeton": jeton, "mot_de_passe": "nouveau-mot-de-passe"},
    )
    assert ok.status_code == 200
    assert verifier_mot_de_passe(u.mot_de_passe_hash, "nouveau-mot-de-passe")
    assert (
        db.scalars(select(Session).where(Session.utilisateur_id == u.id)).first()
        is None
    )
    deuxieme = client.post(
        "/comptes/mot-de-passe/reinitialiser",
        json={"jeton": jeton, "mot_de_passe": "encore-un-autre"},
    )
    assert deuxieme.status_code == 400
    assert "plus valable" in deuxieme.json()["detail"]
    assert autre_session  # la session existait avant


def test_lien_invente_refuse(client):
    reponse = client.post(
        "/comptes/mot-de-passe/reinitialiser",
        json={"jeton": "x" * 43, "mot_de_passe": "nouveau-mot-de-passe"},
    )
    assert reponse.status_code == 400


def test_changer_son_mot_de_passe_garde_la_session_courante(client, db):
    u = _compte(db)
    courante = _connecter(client, db, u)
    creer_session(db, u.id)  # un autre appareil
    faux = client.post(
        "/comptes/moi/mot-de-passe",
        json={"actuel": "faux", "nouveau": "nouveau-mdp-123"},
    )
    assert faux.status_code == 400
    ok = client.post(
        "/comptes/moi/mot-de-passe", json={"actuel": MDP, "nouveau": "nouveau-mdp-123"}
    )
    assert ok.status_code == 200
    restantes = list(db.scalars(select(Session).where(Session.utilisateur_id == u.id)))
    assert len(restantes) == 1 and courante  # seul cet appareil reste connecté


def test_preferences_de_notification(client, db):
    u = _compte(db)
    _connecter(client, db, u)
    reponse = client.patch("/comptes/moi", json={"preferences": {"licences": False}})
    assert reponse.json()["preferences"] == {"licences": False}
    assert (
        client.patch("/comptes/moi", json={"preferences": {"pirate": True}}).status_code
        == 422
    )


def test_telecharger_mes_donnees(client, db):
    u = _compte(db)
    _connecter(client, db, u)
    reponse = client.get("/comptes/moi/donnees")
    assert reponse.status_code == 200
    assert "attachment" in reponse.headers["content-disposition"]
    donnees = reponse.json()
    assert donnees["compte"]["email"] == u.email
    assert "mot_de_passe_hash" not in str(donnees)


def test_supprimer_son_compte_efface_les_donnees_personnelles(client, db):
    u = _compte(db)
    _connecter(client, db, u)
    assert (
        client.post(
            "/comptes/moi/suppression", json={"mot_de_passe": "faux"}
        ).status_code
        == 400
    )
    ok = client.post("/comptes/moi/suppression", json={"mot_de_passe": MDP})
    assert ok.status_code == 200
    db.refresh(u)
    assert u.nom == "Compte supprimé" and u.email.endswith("@eterna.invalid")
    assert db.scalars(
        select(Journal).where(Journal.action == "compte.supprime")
    ).first()
    assert client.get("/comptes/moi").status_code == 401


def test_un_archiveur_retire_ses_archives_avant_de_supprimer_son_compte(client, db):
    u = _compte(db, "archiveur")
    db.add(
        Archive(
            proprietaire_id=u.id,
            titre="Témoignage",
            langues=["fr"],
            cle_original="o.mp4",
            empreinte_sha256="0" * 64,
            statut="publiee",
        )
    )
    db.flush()
    _connecter(client, db, u)
    reponse = client.post("/comptes/moi/suppression", json={"mot_de_passe": MDP})
    assert reponse.status_code == 409


def test_deconnecter_les_autres_appareils(client, db):
    u = _compte(db)
    _connecter(client, db, u)
    creer_session(db, u.id)
    creer_session(db, u.id)
    assert client.get("/comptes/moi/sessions").json() == {"total": 3}
    assert client.post("/comptes/moi/sessions/fermer-autres").json() == {"total": 1}
    assert client.get("/comptes/moi/sessions").json() == {"total": 1}
