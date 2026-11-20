"""P-13 · API de l'équipe Eterna : rôle, décisions, journal, remboursement."""

import re
import uuid

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from test_recherche import publier  # même dossier (rootdir des tests)

from app.api import admin as api_admin
from app.core.db import get_db
from app.core.security import utilisateur_courant
from app.main import app
from app.models import Journal, Licence, Utilisateur
from app.models.base import maintenant_utc
from app.models.licences import DemandeEducation
from app.models.signalements import DemandeRetrait, Signalement
from app.services import recherche, retraits, stockage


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
def connecte(db):
    app.dependency_overrides[get_db] = lambda: db

    def _client(utilisateur):
        app.dependency_overrides[utilisateur_courant] = lambda: utilisateur
        return TestClient(app)

    try:
        yield _client
    finally:
        app.dependency_overrides.clear()


def _licence(db, sequence, createur, statut="active", prix=40000) -> Licence:
    licence = Licence(
        numero=f"ETR-2026-{uuid.uuid4().int % 100000:05d}",
        sequence_id=sequence.id,
        createur_id=createur.id,
        usage="documentaire",
        statut=statut,
        prix_millimes=prix,
        part_archiveur_millimes=prix * 70 // 100,
        part_eterna_millimes=prix - prix * 70 // 100,
        territoire="monde entier",
        debut=maintenant_utc(),
    )
    db.add(licence)
    db.flush()
    return licence


def _journal(db, action):
    return db.scalar(
        select(Journal).where(Journal.action == action).order_by(Journal.id.desc())
    )


def test_un_non_admin_recoit_403_partout(db, connecte):
    """Toutes les routes /admin de l'application, y compris celles ajoutées plus tard."""
    routes = [
        (methode, r.path)
        for r in api_admin.router.routes
        for methode in sorted(getattr(r, "methods", set()) - {"HEAD", "OPTIONS"})
    ]
    assert len(routes) >= 8
    for role in ("createur", "archiveur"):
        client = connecte(_utilisateur(db, role))
        for methode, chemin in routes:
            url = re.sub(r"\{[^}]+\}", str(uuid.uuid4()), chemin)
            assert client.request(methode, url, json={}).status_code == 403, (
                role,
                chemin,
            )


def test_education_refus_exige_un_motif_et_va_au_journal(db, connecte):
    admin = _utilisateur(db, "admin")
    createur = _utilisateur(db, "createur")
    sequence = publier(db, ["Le marché du samedi"])
    demande = DemandeEducation(
        createur_id=createur.id,
        sequence_id=sequence.id,
        etablissement="Université de Tunis",
        statut_personne="Enseignante",
        projet="Cours",
    )
    db.add(demande)
    db.flush()
    client = connecte(admin)

    assert (
        client.post(
            f"/admin/education/{demande.id}/decision", json={"decision": "refuser"}
        ).status_code
        == 422
    )
    r = client.post(
        f"/admin/education/{demande.id}/decision",
        json={"decision": "refuser", "motif": "Le document a expiré."},
    )
    assert r.status_code == 200
    assert r.json()["decision"] == "refusee"
    assert r.json()["motif_refus"] == "Le document a expiré."
    ligne = _journal(db, "education.refusee")
    assert ligne.details["motif"] == "Le document a expiré."
    assert ligne.acteur == str(admin.id)
    # Une décision ne se refait pas.
    assert (
        client.post(
            f"/admin/education/{demande.id}/decision", json={"decision": "accepter"}
        ).status_code
        == 409
    )


def test_education_acceptee_cree_une_licence_gratuite_active(db, connecte):
    admin = _utilisateur(db, "admin")
    createur = _utilisateur(db, "createur")
    sequence = publier(db, ["La neige à Montréal"])
    demande = DemandeEducation(
        createur_id=createur.id,
        sequence_id=sequence.id,
        etablissement="Lycée",
        statut_personne="Professeur",
        projet="Projet",
    )
    db.add(demande)
    db.flush()
    r = connecte(admin).post(
        f"/admin/education/{demande.id}/decision", json={"decision": "accepter"}
    )
    assert r.status_code == 200
    licence = db.scalar(select(Licence).where(Licence.createur_id == createur.id))
    assert (licence.usage, licence.statut, licence.prix_millimes) == (
        "education",
        "active",
        0,
    )
    assert _journal(db, "education.acceptee").details["licence_id"] == str(licence.id)


def test_retirer_rembourse_les_licences_en_cours(db, connecte, monkeypatch):
    monkeypatch.setattr(stockage, "supprimer_document", lambda cle, s3=None: None)
    admin = _utilisateur(db, "admin")
    sequence = publier(db, ["Un carnaval en Haïti"])
    licence = _licence(db, sequence, _utilisateur(db, "createur"), prix=90000)
    demande = retraits.demander_retrait(
        db,
        sequence,
        qui="personne",
        moment=None,
        message="Retirez-moi.",
        cle_piece="pieces/x.pdf",
    )
    db.flush()
    client = connecte(admin)

    liste = client.get("/admin/signalements").json()["retraits"]
    assert [d["id"] for d in liste] == [str(demande.id)]
    assert liste[0]["licences_suspendues"] == 1

    assert (
        client.post(
            f"/admin/retraits/{demande.id}/decision", json={"decision": "retirer"}
        ).status_code
        == 422
    )  # motif
    r = client.post(
        f"/admin/retraits/{demande.id}/decision",
        json={"decision": "retirer", "motif": "Personne identifiée."},
    )
    assert r.status_code == 200
    db.refresh(licence)
    assert licence.statut == "annulee"
    assert not recherche.est_visible(db, sequence.id)
    assert (
        _journal(db, "retrait.retiree").details["remboursement_simule_millimes"]
        == 90000
    )
    assert _journal(db, "retrait.motif").details["motif"] == "Personne identifiée."
    assert db.get(DemandeRetrait, demande.id).cle_piece_identite is None


def test_retablir_quand_l_accord_est_trouve(db, connecte):
    admin = _utilisateur(db, "admin")
    sequence = publier(db, ["Des chants kabyles"])
    demande = retraits.demander_retrait(
        db, sequence, qui="proche", moment=None, message="?", cle_piece=None
    )
    db.flush()
    r = connecte(admin).post(
        f"/admin/retraits/{demande.id}/decision",
        json={"decision": "retablir", "motif": "Accord signé trouvé."},
    )
    assert r.status_code == 200
    assert recherche.est_visible(db, sequence.id)


def test_signalement_traite_et_journal_lisible_et_intact(db, connecte):
    admin = _utilisateur(db, "admin")
    sequence = publier(db, ["Radio et télévision"])
    signalement = retraits.signaler(db, sequence, "sous_titres", "Faute", None)
    db.flush()
    client = connecte(admin)
    assert (
        client.post(
            f"/admin/signalements/{signalement.id}/decision",
            json={"decision": "traite"},
        ).status_code
        == 200
    )
    assert db.get(Signalement, signalement.id).statut == "traite"

    j = client.get("/admin/journal", params={"action": "signalement"}).json()
    assert j["chaine_intacte"] is True
    assert {ligne["action"] for ligne in j["lignes"]} >= {
        "signalement.cree",
        "signalement.traite",
    }

    resume = client.get("/admin/resume").json()
    assert set(resume["en_attente"]) == {
        "education",
        "retraits",
        "signalements",
        "messages",
        "archiveurs",
    }


def test_statistiques_licences_du_jour_et_catalogue(db, connecte):
    """D1 : 30 jours de licences (le jour même compte), usages et statuts du catalogue."""
    admin = _utilisateur(db, "admin")
    createur = _utilisateur(db, "createur")
    sequence = publier(db, ["Le marché du samedi"])
    client = connecte(admin)
    avant = client.get("/admin/statistiques").json()

    _licence(db, sequence, createur, prix=90000)
    _licence(db, sequence, createur, statut="annulee", prix=50000)  # ne compte pas

    r = client.get("/admin/statistiques")
    assert r.status_code == 200
    stats = r.json()
    assert len(stats["jours"]) == 30
    assert stats["jours"][-1]["date"] == maintenant_utc().date().isoformat()
    assert stats["jours"][-1]["licences"] == avant["jours"][-1]["licences"] + 1
    assert (
        stats["jours"][-1]["montant_millimes"]
        == avant["jours"][-1]["montant_millimes"] + 90000
    )
    assert stats["usages"]["documentaire"] == avant["usages"].get("documentaire", 0) + 1
    assert stats["sequences"]["publiee"] >= 1
    assert stats["secondes_archives"] >= 0
