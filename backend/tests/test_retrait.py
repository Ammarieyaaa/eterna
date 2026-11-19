"""P-11 · Demandes de retrait et signalements (règles 10 et 12)."""

import uuid

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from test_recherche import publier  # même dossier (rootdir des tests)

from app.core.db import get_db
from app.core.limiter import limiter
from app.main import app
from app.models import Journal, Licence, Utilisateur
from app.models.base import maintenant_utc
from app.models.signalements import DemandeRetrait, Signalement
from app.services import recherche, retraits, stockage


class FauxS3:
    """Bucket versionné, comme `originaux` : supprimer sans version garde les octets."""

    def __init__(self):
        self.objets: dict[str, bytes] = {}

    def put_object(self, Bucket, Key, Body, **_):
        self.objets[Key] = Body if isinstance(Body, bytes) else Body.read()

    def list_object_versions(self, Bucket, Prefix):
        return {
            "Versions": [
                {"Key": k, "VersionId": "v1"}
                for k in self.objets
                if k.startswith(Prefix)
            ]
        }

    def delete_object(self, Bucket, Key, VersionId=None):
        if VersionId is not None:
            self.objets.pop(Key, None)


@pytest.fixture
def s3(monkeypatch):
    faux = FauxS3()
    monkeypatch.setattr(stockage, "client", lambda: faux)
    monkeypatch.setattr(stockage, "_buckets_prets", lambda: True)
    return faux


@pytest.fixture
def client(db):
    app.dependency_overrides[get_db] = lambda: db
    limiter.reset()
    try:
        yield TestClient(app)
    finally:
        app.dependency_overrides.clear()
        limiter.reset()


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


def _licence(db, sequence, statut="active") -> Licence:
    licence = Licence(
        numero=f"ETR-2026-{uuid.uuid4().int % 100000:05d}",
        sequence_id=sequence.id,
        createur_id=_createur(db).id,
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


def _demander(client, sequence, **extra):
    donnees = {
        "qui": "personne",
        "message": "Je ne veux plus apparaître.",
        "certifie": "true",
        "moment": "vers 0:30",
    }
    donnees.update(extra.pop("donnees", {}))
    return client.post(f"/sequences/{sequence.id}/retrait", data=donnees, **extra)


def test_retrait_bloque_tout_de_suite_et_suspend_les_licences(db, client, s3):
    sequence = publier(db, ["Le marché du samedi"])
    licence = _licence(db, sequence)
    assert recherche.est_visible(db, sequence.id)

    r = _demander(
        client,
        sequence,
        files={"piece_identite": ("cni.pdf", b"%PDF-1.4", "application/pdf")},
    )
    assert r.status_code == 201, r.text

    db.refresh(sequence)
    db.refresh(licence)
    assert sequence.statut == "bloquee"
    assert sequence.motif_blocage == retraits.MOTIF_RETRAIT
    assert not recherche.est_visible(db, sequence.id)
    assert client.get(f"/sequences/{sequence.id}").status_code == 404  # fiche
    assert licence.statut == "suspendue"
    demande = db.scalar(
        select(DemandeRetrait).where(DemandeRetrait.sequence_id == sequence.id)
    )
    assert demande.statut == "a_decider"
    assert demande.cle_piece_identite in s3.objets
    assert db.scalar(
        select(Journal).where(
            Journal.action == "retrait.demande", Journal.objet_id == str(sequence.id)
        )
    )


def test_decision_supprime_la_piece_et_reste_au_journal(db, client, s3):
    sequence = publier(db, ["La neige à Montréal"])
    licence = _licence(db, sequence)
    _demander(
        client, sequence, files={"piece_identite": ("cni.png", b"\x89PNG", "image/png")}
    )
    demande = db.scalar(
        select(DemandeRetrait).where(DemandeRetrait.sequence_id == sequence.id)
    )
    cle = demande.cle_piece_identite
    admin = Utilisateur(
        email=f"a-{uuid.uuid4().hex[:8]}@exemple.org",
        nom="Ines",
        role="admin",
        mot_de_passe_hash="x",
    )
    db.add(admin)
    db.flush()

    retraits.decider_retrait(db, demande, "retiree", admin)
    db.flush()
    db.refresh(licence)
    assert demande.cle_piece_identite is None
    assert cle not in s3.objets
    assert licence.statut == "annulee"
    assert not recherche.est_visible(db, sequence.id)
    assert db.scalar(
        select(Journal).where(
            Journal.action == "retrait.retiree", Journal.objet_id == str(sequence.id)
        )
    )
    with pytest.raises(ValueError):
        retraits.decider_retrait(db, demande, "retablie", admin)


def test_retablie_rend_la_sequence_et_les_licences(db, client, s3):
    sequence = publier(db, ["Un carnaval en Haïti"])
    licence = _licence(db, sequence)
    _demander(client, sequence)
    demande = db.scalar(
        select(DemandeRetrait).where(DemandeRetrait.sequence_id == sequence.id)
    )
    admin = Utilisateur(
        email=f"a-{uuid.uuid4().hex[:8]}@exemple.org",
        nom="Ines",
        role="admin",
        mot_de_passe_hash="x",
    )
    db.add(admin)
    db.flush()
    retraits.decider_retrait(db, demande, "retablie", admin)
    db.flush()
    db.refresh(licence)
    assert recherche.est_visible(db, sequence.id)
    assert licence.statut == "active"


def test_retrait_refuse_sans_certification_ou_demandeur_inconnu(db, client, s3):
    sequence = publier(db, ["Des chants kabyles"])
    assert _demander(client, sequence, donnees={"certifie": "false"}).status_code == 422
    assert _demander(client, sequence, donnees={"qui": "voisin"}).status_code == 422
    db.refresh(sequence)
    assert sequence.statut == "publiee"


def test_retrait_introuvable_pour_une_archive_non_publiee(db, client, s3):
    sequence = publier(db, ["Brouillon"])
    from app.models import Archive

    db.get(Archive, sequence.archive_id).statut = "a_verifier"
    db.flush()
    assert _demander(client, sequence).status_code == 404


def test_limite_de_cinq_demandes_par_heure(db, client, s3):
    sequence = publier(db, ["Fête de mariage"])
    codes = [_demander(client, sequence).status_code for _ in range(6)]
    assert codes[:5] == [201] * 5
    assert codes[5] == 429


def test_signalement_ne_bloque_rien(db, client):
    sequence = publier(db, ["Radio et télévision"])
    r = client.post(
        f"/sequences/{sequence.id}/signalement",
        json={"type": "sous_titres", "message": "Faute ligne 2"},
    )
    assert r.status_code == 201
    assert (
        db.scalar(
            select(Signalement).where(Signalement.sequence_id == sequence.id)
        ).type
        == "sous_titres"
    )
    assert recherche.est_visible(db, sequence.id)


def test_suppression_refusee_pour_un_original():
    with pytest.raises(ValueError):
        stockage.supprimer_document("originaux/x.mp4", s3=FauxS3())
