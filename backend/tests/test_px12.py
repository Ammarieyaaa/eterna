"""PX-12 : un test par faille de l'audit du 22 novembre (attaques rejouées)."""

import threading
import uuid

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select, text
from test_recherche import publier  # même dossier (rootdir des tests)

from app.api import licences as api_licences
from app.core.db import get_db
from app.core.limiter import limiter
from app.core.security import utilisateur_courant
from app.main import app
from app.models import Archive, Licence, Utilisateur
from app.models.base import maintenant_utc
from app.services import (
    courriel,
    flouci,
    retraits,
    signature,
    stockage,
)
from app.services import licences as svc


def _compte(db, role="createur") -> Utilisateur:
    u = Utilisateur(
        email=f"{role}-{uuid.uuid4().hex[:8]}@exemple.org",
        nom="Compte",
        role=role,
        mot_de_passe_hash="x",
    )
    db.add(u)
    db.flush()
    return u


def _retrait(db, sequence):
    return retraits.demander_retrait(
        db, sequence, qui="personne", moment=None, message="Retirez-moi", cle_piece=None
    )


def _licence(db, sequence, createur, statut="active") -> Licence:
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
        debut=maintenant_utc(),
    )
    db.add(licence)
    db.flush()
    return licence


@pytest.fixture
def client(db):
    app.dependency_overrides[get_db] = lambda: db
    limiter.reset()
    try:
        yield TestClient(app)
    finally:
        app.dependency_overrides.clear()
        limiter.reset()


# --- Point 4 : « rétablir » ne republie que ce qui doit l'être ------------------------


def test_retablir_ne_publie_pas_une_sequence_bloquee_pour_autre_chose(db):
    sequence = publier(db, ["Le souk"])
    sequence.statut, sequence.motif_blocage = "bloquee", "droits à confirmer"
    db.flush()
    demande = _retrait(db, sequence)
    retraits.decider_retrait(db, demande, "retablie", _compte(db, "admin"))
    assert (sequence.statut, sequence.motif_blocage) == (
        "bloquee",
        "droits à confirmer",
    )


def test_deux_demandes_l_etat_d_avant_la_premiere_est_garde(db):
    sequence = publier(db, ["Le souk"])
    sequence.statut, sequence.motif_blocage = "bloquee", "droits à confirmer"
    db.flush()
    admin = _compte(db, "admin")
    premiere, seconde = _retrait(db, sequence), _retrait(db, sequence)
    retraits.decider_retrait(db, premiere, "retablie", admin)
    retraits.decider_retrait(db, seconde, "retablie", admin)
    assert sequence.motif_blocage == "droits à confirmer"


def test_retablir_une_demande_ne_ramene_pas_ce_qu_une_autre_a_retire(db):
    sequence = publier(db, ["Le souk"])
    licence = _licence(db, sequence, _compte(db))
    admin = _compte(db, "admin")
    premiere, seconde = _retrait(db, sequence), _retrait(db, sequence)
    retraits.decider_retrait(db, premiere, "retiree", admin)
    retraits.decider_retrait(db, seconde, "retablie", admin)
    db.refresh(licence)
    assert sequence.statut == "bloquee" and licence.statut == "annulee"


def test_retablir_apres_retrait_de_tout_par_l_archiveur(db):
    sequence = publier(db, ["Le souk"])
    demande = _retrait(db, sequence)
    db.get(Archive, sequence.archive_id).statut = "bloquee"
    db.flush()
    retraits.decider_retrait(db, demande, "retablie", _compte(db, "admin"))
    assert sequence.statut == "bloquee"


def test_retablir_republie_le_cas_normal(db):
    sequence = publier(db, ["Le souk"])
    demande = _retrait(db, sequence)
    retraits.decider_retrait(db, demande, "retablie", _compte(db, "admin"))
    assert (sequence.statut, sequence.motif_blocage) == ("publiee", None)


# --- Point 6 : paiement et retrait ----------------------------------------------------


def test_paiement_flouci_abouti_apres_un_retrait_nait_suspendu(db, monkeypatch):
    sequence = publier(db, ["Le souk"])
    licence = _licence(db, sequence, _compte(db), "en_attente")
    _retrait(db, sequence)
    etat = type(
        "Etat",
        (),
        {
            "statut": "SUCCESS",
            "reference": str(licence.id),
            "montant_millimes": licence.prix_millimes,
        },
    )()
    monkeypatch.setattr(flouci, "verifier", lambda _id: etat)
    licence, facture = svc.confirmer_paiement_flouci(db, "PAY123456")
    assert licence.statut == "suspendue" and facture is not None
    # Retour du créateur puis webhook : une seule facture.
    assert svc.confirmer_paiement_flouci(db, "PAY123456")[1].id == facture.id


def test_verrou_commun_retrait_et_paiement(db, moteur):
    """Le verrou est bien pris en base : une autre connexion doit attendre."""
    with moteur.connect() as autre:
        ligne = autre.execute(text("SELECT id FROM sequence LIMIT 1")).scalar()
        if ligne is None:
            pytest.skip("aucune séquence validée en base pour tester le verrou")
        autre.rollback()
        retraits.verrouiller_sequence(db, ligne)
        autre.execute(text("SET lock_timeout = '300ms'"))
        with pytest.raises(Exception, match="lock timeout"):
            autre.execute(
                text("SELECT id FROM sequence WHERE id = :id FOR UPDATE"), {"id": ligne}
            )
        autre.rollback()


def test_paiement_simule_refuse_quand_flouci_est_reel(db, client, monkeypatch):
    createur = _compte(db)
    licence = _licence(db, publier(db, ["Le souk"]), createur, "en_attente")
    app.dependency_overrides[utilisateur_courant] = lambda: createur
    monkeypatch.setattr(api_licences.flouci, "configure", lambda: True)
    monkeypatch.setattr(api_licences.settings, "flouci_mode_test", False)
    r = client.post(f"/licences/{licence.id}/paiement", json={"moyen": "carte"})
    assert r.status_code == 403
    assert db.scalar(select(Licence.statut).where(Licence.id == licence.id)) == (
        "en_attente"
    )


# --- Codes : essais simultanés --------------------------------------------------------


def test_essais_simultanes_tous_comptes():
    class Lent(signature.MagasinMemoire):
        verrou = threading.Lock()

        def incrementer(self, cle, duree_s):
            with self.verrou:
                return super().incrementer(cle, duree_s)

    magasin = Lent()
    archive = Archive(id=uuid.uuid4())
    personne = Utilisateur(id=uuid.uuid4())
    cle = signature._cle(archive.id, personne.id)
    magasin.ecrire(cle, {"empreinte": "0" * 64}, 600)
    resultats = []

    def essai():
        try:
            signature.verifier_code(magasin, archive, personne, "000000")
        except (signature.CodeRefuse, signature.TropDEssais) as erreur:
            resultats.append(type(erreur))

    fils = [threading.Thread(target=essai) for _ in range(40)]
    [f.start() for f in fils]
    [f.join() for f in fils]
    assert resultats.count(signature.CodeRefuse) == signature.ESSAIS_MAX
    assert resultats.count(signature.TropDEssais) == 40 - signature.ESSAIS_MAX


# --- Mot de passe oublié --------------------------------------------------------------


def test_lien_de_reinitialisation_par_courriel_jamais_au_journal(
    db, client, monkeypatch, caplog
):
    u = _compte(db)
    envois = []
    monkeypatch.setattr(courriel, "configure", lambda: True)
    monkeypatch.setattr(courriel, "envoyer", lambda *a: envois.append(a))
    r = client.post("/comptes/mot-de-passe-oublie", json={"email": u.email})
    assert r.status_code == 202
    [(adresse, _, corps)] = envois
    assert adresse == u.email and "jeton=" in corps
    assert "jeton=" not in caplog.text


# --- Point 5 : liens signés -----------------------------------------------------------


def test_liens_signes_par_le_compte_en_lecture_seule(monkeypatch):
    s = stockage.settings
    monkeypatch.setattr(s, "minio_root_user", "principal")
    monkeypatch.setattr(s, "minio_root_password", "secret-principal")
    monkeypatch.setattr(s, "minio_lecture_user", "eterna-lecture")
    monkeypatch.setattr(s, "minio_lecture_password", "secret-lecture")
    monkeypatch.setattr(s, "s3_endpoint_public", "http://localhost:9000")
    stockage._client_public.cache_clear()
    try:
        lien = stockage.lien_signe("archives/x.mp4")
        assert "eterna-lecture" in lien and "principal" not in lien
    finally:
        stockage._client_public.cache_clear()
