"""Paiement Flouci : création, confirmation par verify_payment, webhook signé.

Flouci est remplacé par un faux (`flouci._requete`) : aucun appel réseau.
"""

from __future__ import annotations

import hashlib
import hmac
import time

import pytest
from sqlalchemy import select
from test_licences import _client, _sequence_publiee, _utilisateur

from app.main import app
from app.models import Journal
from app.models.licences import Facture, Paiement
from app.services import flouci
from app.services import licences as svc

CLE_PRIVEE = "cle-privee-de-test"


class FauxFlouci:
    """Répond comme l'API Flouci v2 (d'après https://docs.flouci.com)."""

    def __init__(self):
        self.statut = "SUCCESS"
        self.montant: int | None = None
        self.reference: str | None = None
        self.appels: list[tuple[str, str, dict | None]] = []

    def __call__(self, methode, chemin, corps=None):
        self.appels.append((methode, chemin, corps))
        if chemin == "/api/v2/generate_payment":
            self.montant = int(corps["amount"])
            self.reference = corps["developer_tracking_id"]
            return {
                "result": {
                    "success": True,
                    "payment_id": "PAYtest123",
                    "link": "https://checkout.flouci.com/eterna/PAYtest123",
                    "developer_tracking_id": self.reference,
                },
                "code": 0,
            }
        if chemin.startswith("/api/v2/verify_payment/"):
            return {
                "success": True,
                "result": {
                    "type": "card",
                    "amount": self.montant,
                    "status": self.statut,
                    "developer_tracking_id": self.reference,
                },
            }
        raise AssertionError(chemin)


@pytest.fixture
def faux(monkeypatch):
    f = FauxFlouci()
    monkeypatch.setattr(flouci.settings, "flouci_cle_publique", "cle-publique-de-test")
    monkeypatch.setattr(flouci.settings, "flouci_cle_privee", CLE_PRIVEE)
    monkeypatch.setattr(flouci.settings, "url_interface", "http://localhost:3000")
    monkeypatch.setattr(flouci, "_requete", f)
    yield f
    app.dependency_overrides.clear()


def _licence_a_payer(db, createur):
    seq = _sequence_publiee(db, 90_000)
    return svc.creer_licence(db, createur, seq.id, "documentaire", True)


def test_sans_cles_503_l_interface_garde_le_simule(db, monkeypatch):
    monkeypatch.setattr(flouci.settings, "flouci_cle_publique", "")
    createur = _utilisateur(db)
    licence = _licence_a_payer(db, createur)
    r = _client(db, createur).post(f"/licences/{licence.id}/paiement/flouci")
    app.dependency_overrides.clear()
    assert r.status_code == 503


def test_paiement_reussi_de_bout_en_bout(db, faux):
    createur = _utilisateur(db)
    licence = _licence_a_payer(db, createur)
    client = _client(db, createur)

    r = client.post(f"/licences/{licence.id}/paiement/flouci")
    assert r.status_code == 200, r.text
    assert r.json() == {
        "payment_id": "PAYtest123",
        "lien": "https://checkout.flouci.com/eterna/PAYtest123",
    }
    _, _, corps = faux.appels[0]
    assert corps["amount"] == "90000"  # millimes, en chaîne
    assert corps["developer_tracking_id"] == str(licence.id)
    assert corps["success_link"].endswith(f"/paiement/{licence.id}/flouci?issue=succes")
    assert "webhook" not in corps  # pas d'adresse publique en local
    db.refresh(licence)
    assert licence.statut == "en_attente"  # rien n'est activé avant la vérification

    r = client.post(
        f"/licences/{licence.id}/paiement/flouci/confirmation",
        json={"payment_id": "PAYtest123"},
    )
    assert r.status_code == 200, r.text
    assert r.json()["licence"]["statut"] == "active"
    paiement = db.scalar(select(Paiement).where(Paiement.licence_id == licence.id))
    assert (paiement.moyen, paiement.simule) == ("flouci", False)
    entree = db.scalar(
        select(Journal).where(
            Journal.action == "licence.payee", Journal.objet_id == str(licence.id)
        )
    )
    assert entree.details["payment_id"] == "PAYtest123"
    assert entree.details["simule"] is False


def test_confirmation_deux_fois_une_seule_facture(db, faux):
    createur = _utilisateur(db)
    licence = _licence_a_payer(db, createur)
    client = _client(db, createur)
    client.post(f"/licences/{licence.id}/paiement/flouci")
    for _ in range(2):
        r = client.post(
            f"/licences/{licence.id}/paiement/flouci/confirmation",
            json={"payment_id": "PAYtest123"},
        )
        assert r.status_code == 200
    factures = db.scalars(select(Facture).where(Facture.licence_id == licence.id)).all()
    assert len(factures) == 1


@pytest.mark.parametrize(
    ("statut", "code"), [("FAILURE", 402), ("EXPIRED", 402), ("PENDING", 409)]
)
def test_paiement_non_abouti_rien_n_est_active(db, faux, statut, code):
    createur = _utilisateur(db)
    licence = _licence_a_payer(db, createur)
    client = _client(db, createur)
    client.post(f"/licences/{licence.id}/paiement/flouci")
    faux.statut = statut
    r = client.post(
        f"/licences/{licence.id}/paiement/flouci/confirmation",
        json={"payment_id": "PAYtest123"},
    )
    assert r.status_code == code
    db.refresh(licence)
    assert licence.statut == "en_attente"


def test_montant_different_refuse(db, faux):
    createur = _utilisateur(db)
    licence = _licence_a_payer(db, createur)
    client = _client(db, createur)
    client.post(f"/licences/{licence.id}/paiement/flouci")
    faux.montant = 1_000
    r = client.post(
        f"/licences/{licence.id}/paiement/flouci/confirmation",
        json={"payment_id": "PAYtest123"},
    )
    assert r.status_code == 402
    db.refresh(licence)
    assert licence.statut == "en_attente"


def test_paiement_d_une_autre_licence_refuse(db, faux):
    createur = _utilisateur(db)
    licence = _licence_a_payer(db, createur)
    autre = _licence_a_payer(db, createur)
    client = _client(db, createur)
    client.post(f"/licences/{licence.id}/paiement/flouci")
    r = client.post(
        f"/licences/{autre.id}/paiement/flouci/confirmation",
        json={"payment_id": "PAYtest123"},
    )
    assert r.status_code == 402


def test_licence_d_un_autre_createur_interdite(db, faux):
    createur, intrus = _utilisateur(db), _utilisateur(db)
    licence = _licence_a_payer(db, createur)
    assert (
        _client(db, intrus).post(f"/licences/{licence.id}/paiement/flouci").status_code
        == 403
    )


def _signature(payment_id, success, t=None, cle=CLE_PRIVEE):
    t = int(t if t is not None else time.time())
    signe = f"{t}.payment_id={payment_id}&success={success}"
    return (
        f"t={t},v1="
        + hmac.new(cle.encode(), signe.encode(), hashlib.sha256).hexdigest()
    )


def test_webhook_signe_active_la_licence(db, faux):
    createur = _utilisateur(db)
    licence = _licence_a_payer(db, createur)
    client = _client(db, createur)  # le webhook, lui, n'a besoin d'aucune session
    client.post(f"/licences/{licence.id}/paiement/flouci")
    r = client.get(
        "/paiements/flouci/webhook",
        params={"payment_id": "PAYtest123", "success": "True"},
        headers={"X-Flouci-Signature": _signature("PAYtest123", "True")},
    )
    assert r.status_code == 200
    db.refresh(licence)
    assert licence.statut == "active"


@pytest.mark.parametrize(
    "entete",
    [
        None,
        "t=1,v1=abc",
        _signature("PAYtest123", "True", cle="mauvaise-cle"),
        _signature("PAYtest123", "True", t=time.time() - 3600),  # rejeu
    ],
)
def test_webhook_mal_signe_refuse(db, faux, entete):
    from fastapi.testclient import TestClient

    from app.core.db import get_db

    app.dependency_overrides[get_db] = lambda: db
    headers = {"X-Flouci-Signature": entete} if entete else {}
    r = TestClient(app).get(
        "/paiements/flouci/webhook",
        params={"payment_id": "PAYtest123", "success": "True"},
        headers=headers,
    )
    assert r.status_code == 401
    assert faux.appels == []  # Flouci n'est même pas interrogé


def test_l_interface_sait_si_flouci_est_branche(db, faux, monkeypatch):
    from fastapi.testclient import TestClient

    assert TestClient(app).get("/paiements/flouci").json() == {
        "actif": True,
        "test": True,
    }
    monkeypatch.setattr(flouci.settings, "flouci_cle_privee", "")
    assert TestClient(app).get("/paiements/flouci").json()["actif"] is False
