"""Favoris (B2, B3) : connecté seulement, séquences visibles seulement."""

import uuid

from fastapi.testclient import TestClient
from test_recherche import publier  # même dossier (rootdir des tests)

from app.core.db import get_db
from app.core.security import utilisateur_courant
from app.main import app
from app.models import Utilisateur


def _client(db, utilisateur=None) -> TestClient:
    app.dependency_overrides[get_db] = lambda: db
    if utilisateur is not None:
        app.dependency_overrides[utilisateur_courant] = lambda: utilisateur
    return TestClient(app)


def test_favoris_ajout_liste_retrait(db):
    createur = Utilisateur(
        email=f"createur-{uuid.uuid4().hex[:8]}@exemple.org",
        nom="Nadia",
        role="createur",
        mot_de_passe_hash="x",
    )
    db.add(createur)
    db.flush()
    visible = publier(db, ["La neige"])
    cachee = publier(db, ["Le marché"])
    cachee.statut = "brouillon"
    db.flush()
    try:
        client = _client(db, createur)
        assert client.post(f"/favoris/{visible.id}").status_code == 204
        assert client.post(f"/favoris/{visible.id}").status_code == 204  # sans doublon
        assert client.post(f"/favoris/{cachee.id}").status_code == 404
        assert client.get("/favoris").json() == [str(visible.id)]
        assert client.delete(f"/favoris/{visible.id}").status_code == 204
        assert client.get("/favoris").json() == []
    finally:
        app.dependency_overrides.clear()


def test_favoris_reserves_aux_comptes_connectes(db):
    try:
        assert _client(db).get("/favoris").status_code == 401
    finally:
        app.dependency_overrides.clear()
