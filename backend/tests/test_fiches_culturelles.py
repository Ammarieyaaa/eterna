"""P-15 · Fiche culturelle : qui la demande, qui la voit, qui la retire, et le journal."""

import uuid
from datetime import timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from test_recherche import publier  # même dossier (rootdir des tests)

from app.api import fiches_culturelles as api_fiches
from app.core.db import get_db
from app.core.limiter import limiter
from app.core.security import utilisateur_courant
from app.main import app
from app.models import Archive, FicheCulturelle, Journal, Sequence, Utilisateur
from app.models.base import maintenant_utc

URL = "/sequences/{}/fiche-culturelle"


def _compte(db, role, nom="Nadia") -> Utilisateur:
    u = Utilisateur(
        email=f"{role}-{uuid.uuid4().hex[:8]}@exemple.org",
        nom=nom,
        role=role,
        mot_de_passe_hash="x",
    )
    db.add(u)
    db.flush()
    return u


class FausseFile:
    def __init__(self, erreur=None):
        self.taches, self.erreur = [], erreur

    def enqueue(self, nom, *args, **_):
        if self.erreur:
            raise self.erreur
        self.taches.append((nom, args))
        return type("Tache", (), {"id": "tache-1"})()


@pytest.fixture
def client(db):
    file = FausseFile()
    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[api_fiches.file_fiches] = lambda: file
    limiter.reset()

    def _client(utilisateur):
        app.dependency_overrides[utilisateur_courant] = lambda: utilisateur
        c = TestClient(app)
        c.file = file
        return c

    try:
        yield _client
    finally:
        app.dependency_overrides.clear()
        limiter.reset()


def _archiveur_de(db, sequence: Sequence) -> Utilisateur:
    archive = db.get(Archive, sequence.archive_id)
    return db.get(Utilisateur, archive.proprietaire_id)


def _journal(db, action, sequence):
    # Seulement les lignes de cette séquence : la base locale peut en contenir d'autres.
    requete = select(Journal).where(
        Journal.action == action, Journal.objet_id == str(sequence.id)
    )
    return db.scalars(requete).all()


def _prete(db, sequence, createur, **champs) -> FicheCulturelle:
    fiche = FicheCulturelle(
        sequence_id=sequence.id,
        demandeur_id=createur.id,
        statut="prete",
        affirmations=[
            {"texte": "Une phrase sourcée.", "source": "W1", "citation": "c"}
        ],
        sources=[{"id": "W1", "type": "wikipedia", "titre": "Chéchia"}],
        prete_le=maintenant_utc(),
        **champs,
    )
    db.add(fiche)
    db.flush()
    return fiche


# --- Demander ------------------------------------------------------------------------


def test_le_createur_demande_mise_en_file_et_journal(db, client):
    sequence = publier(db, ["On allait au souk."])
    createur = _compte(db, "createur")
    c = client(createur)

    r = c.post(URL.format(sequence.id))
    assert r.status_code == 202
    assert r.json()["statut"] == "en_cours"
    (nom, (fiche_id,)) = c.file.taches[0]
    assert nom == "fiche_culturelle.preparer_fiche_culturelle"
    fiche = db.get(FicheCulturelle, uuid.UUID(fiche_id))
    assert fiche.demandeur_id == createur.id and fiche.sequence_id == sequence.id
    (ligne,) = _journal(db, "fiche_culturelle.demandee", sequence)
    assert ligne.acteur == str(createur.id) and ligne.details["fiche_id"] == fiche_id

    # Une deuxième demande renvoie la même fiche, sans nouvelle tâche.
    assert c.post(URL.format(sequence.id)).json()["id"] == fiche_id
    assert len(c.file.taches) == 1

    lue = c.get(URL.format(sequence.id)).json()
    assert lue["peut_demander"] is True and lue["fiche"]["statut"] == "en_cours"


@pytest.mark.parametrize("role", ["archiveur", "admin"])
def test_seul_un_createur_demande(db, client, role):
    sequence = publier(db, ["On allait au souk."])
    r = client(_compte(db, role)).post(URL.format(sequence.id))
    assert r.status_code == 403


def test_sequence_non_visible_404(db, client):
    sequence = publier(db, ["On allait au souk."])
    sequence.statut = "brouillon"  # règle 1 : pas encore signée
    db.flush()
    c = client(_compte(db, "createur"))
    assert c.post(URL.format(sequence.id)).status_code == 404
    assert c.get(URL.format(sequence.id)).status_code == 404
    assert c.post(URL.format(uuid.uuid4())).status_code == 404


def test_file_injoignable_503_sans_fiche(db, client):
    sequence = publier(db, ["On allait au souk."])
    c = client(_compte(db, "createur"))
    c.file.erreur = ConnectionError("redis arrêté")
    assert c.post(URL.format(sequence.id)).status_code == 503
    requete = select(FicheCulturelle).where(FicheCulturelle.sequence_id == sequence.id)
    assert db.scalars(requete).all() == []


def test_nouvel_essai_apres_un_echec(db, client):
    sequence = publier(db, ["On allait au souk."])
    createur = _compte(db, "createur")
    fiche = FicheCulturelle(
        sequence_id=sequence.id,
        demandeur_id=createur.id,
        statut="echec",
        remarque="Le modèle local ne répond pas.",
    )
    db.add(fiche)
    db.flush()
    c = client(createur)
    r = c.post(URL.format(sequence.id))
    assert r.status_code == 202 and r.json()["id"] == str(fiche.id)
    assert fiche.statut == "en_cours" and fiche.remarque is None
    assert len(c.file.taches) == 1


def test_fiche_vide_refaite_a_la_demande(db, client):
    sequence = publier(db, ["On allait au souk."])
    createur = _compte(db, "createur")
    fiche = FicheCulturelle(
        sequence_id=sequence.id, demandeur_id=createur.id, statut="vide"
    )
    db.add(fiche)
    db.flush()
    c = client(createur)
    assert c.post(URL.format(sequence.id)).status_code == 202
    assert fiche.statut == "en_cours" and len(c.file.taches) == 1


def test_preparation_perdue_devient_un_echec(db, client):
    sequence = publier(db, ["On allait au souk."])
    createur = _compte(db, "createur")
    fiche = FicheCulturelle(sequence_id=sequence.id, demandeur_id=createur.id)
    db.add(fiche)
    db.flush()
    fiche.cree_le = maintenant_utc() - timedelta(minutes=20)
    db.flush()
    lue = client(createur).get(URL.format(sequence.id)).json()["fiche"]
    assert lue["statut"] == "echec" and "trop de temps" in lue["remarque"]


# --- Qui la voit ---------------------------------------------------------------------


def test_un_autre_createur_ne_voit_pas_la_fiche(db, client):
    sequence = publier(db, ["On allait au souk."])
    _prete(db, sequence, _compte(db, "createur"))
    autre = client(_compte(db, "createur", nom="Karim")).get(URL.format(sequence.id))
    assert autre.status_code == 200
    assert autre.json()["fiche"] is None and autre.json()["peut_demander"] is True


def test_le_createur_voit_sa_fiche_et_ses_sources(db, client):
    sequence = publier(db, ["On allait au souk."])
    createur = _compte(db, "createur")
    _prete(db, sequence, createur)
    fiche = client(createur).get(URL.format(sequence.id)).json()["fiche"]
    assert fiche["statut"] == "prete"
    assert fiche["affirmations"][0]["source"] == "W1"
    assert fiche["sources"][0]["titre"] == "Chéchia"


def test_l_archiveur_et_l_equipe_voient_toutes_les_fiches(db, client):
    sequence = publier(db, ["On allait au souk."])
    _prete(db, sequence, _compte(db, "createur", nom="Nadia"))
    _prete(db, sequence, _compte(db, "createur", nom="Karim"))
    for compte in (_archiveur_de(db, sequence), _compte(db, "admin")):
        vue = client(compte).get(URL.format(sequence.id)).json()
        assert vue["controle"] is True and vue["peut_demander"] is False
        assert sorted(f["demandeur"] for f in vue["fiches"]) == ["Karim", "Nadia"]


def test_un_autre_archiveur_ne_controle_pas(db, client):
    sequence = publier(db, ["On allait au souk."])
    _prete(db, sequence, _compte(db, "createur"))
    c = client(_compte(db, "archiveur"))
    vue = c.get(URL.format(sequence.id)).json()
    assert vue["controle"] is False and vue["fiche"] is None
    assert c.post(URL.format(sequence.id) + "/retrait").status_code == 404


# --- Retrait -------------------------------------------------------------------------


def test_l_archiveur_retire_et_plus_aucune_fiche_ensuite(db, client):
    sequence = publier(db, ["On allait au souk."])
    createur = _compte(db, "createur")
    fiche = _prete(db, sequence, createur)
    archiveur = _archiveur_de(db, sequence)

    r = client(archiveur).post(URL.format(sequence.id) + "/retrait")
    assert r.status_code == 200 and r.json()["fiches"] == 1
    assert fiche.statut == "retiree" and fiche.retiree_par == archiveur.id
    (ligne,) = _journal(db, "fiche_culturelle.retiree", sequence)
    assert ligne.acteur == str(archiveur.id)

    c = client(createur)
    vue = c.get(URL.format(sequence.id)).json()
    assert vue["retiree"] is True and vue["fiche"] is None
    assert vue["peut_demander"] is False
    r = c.post(URL.format(sequence.id))
    assert r.status_code == 409 and "retiré" in r.json()["detail"]
    assert c.file.taches == []


def test_retrait_sans_fiche_404(db, client):
    sequence = publier(db, ["On allait au souk."])
    r = client(_archiveur_de(db, sequence)).post(URL.format(sequence.id) + "/retrait")
    assert r.status_code == 404
