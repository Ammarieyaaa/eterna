"""Tableau de bord de l'archiveur (C1) : indicateurs calculés sur ses seules archives."""

import uuid

from fastapi.testclient import TestClient

from app.core.db import get_db
from app.core.security import utilisateur_courant
from app.main import app
from app.models import Archive, Licence, Sequence, Utilisateur
from app.models.base import maintenant_utc


def _utilisateur(db, role="archiveur") -> Utilisateur:
    u = Utilisateur(
        email=f"{role}-{uuid.uuid4().hex[:8]}@exemple.org",
        nom="Amel Haddad",
        organisation="Fonds Mémoire du Sud",
        role=role,
        mot_de_passe_hash="x",
    )
    db.add(u)
    db.flush()
    return u


def _archive(db, proprietaire, statut, duree_s, sequences):
    archive = Archive(
        proprietaire_id=proprietaire.id,
        titre="Archive",
        cle_original="originaux/x.mp4",
        empreinte_sha256="a" * 64,
        statut=statut,
        duree_s=duree_s,
        droits_detenus=True,
    )
    db.add(archive)
    db.flush()
    creees = []
    for n, statut_seq in enumerate(sequences):
        s = Sequence(
            archive_id=archive.id,
            numero=n + 1,
            debut_s=10.0 * n,
            fin_s=10.0 * (n + 1),
            statut=statut_seq,
        )
        db.add(s)
        creees.append(s)
    db.flush()
    return creees


def _client(db, utilisateur) -> TestClient:
    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[utilisateur_courant] = lambda: utilisateur
    return TestClient(app)


def test_resume_compte_seulement_les_archives_de_l_archiveur(db):
    moi = _utilisateur(db)
    autre = _utilisateur(db)
    publiees = _archive(db, moi, "publiee", 3600.0, ["publiee", "publiee", "bloquee"])
    _archive(db, moi, "a_verifier", 1800.0, ["brouillon", "brouillon"])
    _archive(db, autre, "publiee", 7200.0, ["publiee"])
    createur = _utilisateur(db, "createur")
    db.add(
        Licence(
            numero=f"ETR-2026-{uuid.uuid4().int % 100000:05d}",
            sequence_id=publiees[0].id,
            createur_id=createur.id,
            usage="documentaire",
            statut="active",
            prix_millimes=90000,
            part_archiveur_millimes=63000,
            part_eterna_millimes=27000,
            territoire="monde entier",
            debut=maintenant_utc(),
        )
    )
    db.flush()
    try:
        r = _client(db, moi).get("/archiveur/resume")
        assert r.status_code == 200
        d = r.json()
        assert d["secondes_archives"] == 5400.0
        assert d["sequences_publiees"] == 2
        assert d["sequences_a_verifier"] == 2
        assert d["revenus_mois_millimes"] == 63000
        assert d["part_archiveur_pourcent"] == 70
    finally:
        app.dependency_overrides.clear()


def test_resume_reserve_aux_archiveurs(db):
    try:
        r = _client(db, _utilisateur(db, "createur")).get("/archiveur/resume")
        assert r.status_code == 403
    finally:
        app.dependency_overrides.clear()
