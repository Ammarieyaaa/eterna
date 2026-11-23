"""Tests des licences, paiement simulé et partage 70/30 (P-09, issue #62).

Ces tests utilisent la fixture `db` du conftest.py (PostgreSQL requis).
Sans base joignable, ils sont ignorés avec un message clair.
"""

from __future__ import annotations

import uuid

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.security import utilisateur_courant
from app.main import app
from app.models import Journal, Utilisateur
from app.models.sequences import Sequence
from app.services import licences as svc

# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------


def _utilisateur(db: Session, role: str = "createur") -> Utilisateur:
    u = Utilisateur(
        email=f"{role}-{uuid.uuid4().hex[:8]}@exemple.org",
        nom=f"Compte {role.title()}",
        role=role,
        mot_de_passe_hash="x",
    )
    db.add(u)
    db.flush()
    return u


def _archiveur(db: Session) -> Utilisateur:
    return _utilisateur(db, "archiveur")


def _sequence_publiee(db: Session, prix_millimes: int = 90_000) -> Sequence:
    """Crée une séquence publiée avec un prix documentaire."""
    archiveur = _archiveur(db)
    from app.models import Archive

    # Archive signée et publiée, droits confirmés : sinon la séquence n'est pas visible.
    archive = Archive(
        proprietaire_id=archiveur.id,
        titre="Archive test",
        cle_original="test.mp4",
        empreinte_sha256="a" * 64,
        statut="publiee",
        droits_detenus=True,
        accord_personnes=True,
    )
    db.add(archive)
    db.flush()

    seq = Sequence(
        archive_id=archive.id,
        numero=1,
        debut_s=0.0,
        fin_s=10.0,
        statut="publiee",
        prix_documentaire_millimes=prix_millimes,
    )
    db.add(seq)
    db.flush()
    return seq


def _client(db: Session, utilisateur: Utilisateur | None = None) -> TestClient:
    app.dependency_overrides[get_db] = lambda: db
    if utilisateur is not None:
        app.dependency_overrides[utilisateur_courant] = lambda: utilisateur
    return TestClient(app)


# ---------------------------------------------------------------------------
# Calcul 70/30
# ---------------------------------------------------------------------------


def test_calcul_partage_70_30():
    """90 DT → 63 DT pour l'archiveur, 27 DT pour Eterna (en millimes)."""
    part_archiveur, part_eterna = svc.calculer_partage(90_000)
    assert part_archiveur == 63_000
    assert part_eterna == 27_000
    assert part_archiveur + part_eterna == 90_000


def test_calcul_partage_somme_toujours_egale_prix():
    """Les deux parts s'additionnent toujours au prix total (sans reste)."""
    for prix in (1, 3, 7, 100, 1_000, 90_000, 150_001):
        a, e = svc.calculer_partage(prix)
        assert a + e == prix, f"Echec pour prix={prix}"


def test_prix_documentaire():
    """Le prix documentaire est celui fixé par l'archiveur."""

    class SeqFactice:
        prix_documentaire_millimes = 90_000

    assert svc.prix_pour_usage(SeqFactice(), "documentaire") == 90_000


def test_prix_reseaux_45_pourcent():
    """Réseaux = 45 % du prix documentaire."""

    class SeqFactice:
        prix_documentaire_millimes = 90_000

    # 90 000 × 45 // 100 = 40 500
    assert svc.prix_pour_usage(SeqFactice(), "reseaux") == 40_500


def test_prix_education_zero():
    """Éducation = gratuit."""

    class SeqFactice:
        prix_documentaire_millimes = 90_000

    assert svc.prix_pour_usage(SeqFactice(), "education") == 0


# ---------------------------------------------------------------------------
# Visibilité (règle 1)
# ---------------------------------------------------------------------------


def test_sequence_non_publiee_renvoie_404(db):
    """Une séquence brouillon ou bloquée est introuvable pour les licences."""
    createur = _utilisateur(db)
    archiveur = _archiveur(db)
    from app.models import Archive

    archive = Archive(
        proprietaire_id=archiveur.id,
        titre="Archive invisible",
        cle_original="inv.mp4",
        empreinte_sha256="b" * 64,
        statut="a_verifier",
    )
    db.add(archive)
    db.flush()
    seq = Sequence(
        archive_id=archive.id,
        numero=1,
        debut_s=0.0,
        fin_s=5.0,
        statut="brouillon",
        prix_documentaire_millimes=50_000,
    )
    db.add(seq)
    db.flush()

    try:
        client = _client(db, createur)
        r = client.post(
            "/licences",
            json={
                "sequence_id": str(seq.id),
                "usage": "documentaire",
                "conditions_acceptees": True,
            },
        )
        assert r.status_code == 404
    finally:
        app.dependency_overrides.clear()


def test_sequence_sous_demande_de_retrait_ne_se_licencie_pas(db):
    """Règle 10 : une demande de retrait bloque la séquence tout de suite, licences comprises."""
    from app.models.signalements import DemandeRetrait

    createur = _utilisateur(db)
    seq = _sequence_publiee(db)
    db.add(
        DemandeRetrait(
            sequence_id=seq.id, qui="personne", message="Je ne veux plus apparaître."
        )
    )
    db.flush()
    try:
        client = _client(db, createur)
        for chemin, corps in (
            ("/licences/devis", {"sequence_id": str(seq.id), "usage": "documentaire"}),
            (
                "/licences",
                {
                    "sequence_id": str(seq.id),
                    "usage": "documentaire",
                    "conditions_acceptees": True,
                },
            ),
        ):
            assert client.post(chemin, json=corps).status_code == 404, chemin
    finally:
        app.dependency_overrides.clear()


def test_sequence_d_une_archive_non_signee_ne_se_licencie_pas(db):
    """Règle 9 : sans la signature de l'archiveur, pas de licence."""
    createur = _utilisateur(db)
    seq = _sequence_publiee(db)
    from app.models import Archive

    archive = db.get(Archive, seq.archive_id)
    archive.statut = "a_verifier"
    db.flush()
    try:
        r = _client(db, createur).post(
            "/licences",
            json={
                "sequence_id": str(seq.id),
                "usage": "documentaire",
                "conditions_acceptees": True,
            },
        )
        assert r.status_code == 404
    finally:
        app.dependency_overrides.clear()


# ---------------------------------------------------------------------------
# Propriété (règle de sécurité)
# ---------------------------------------------------------------------------


def test_payer_licence_d_un_autre_renvoie_403(db):
    """Un créateur ne peut pas payer la licence d'un autre (403)."""
    createur1 = _utilisateur(db)
    createur2 = _utilisateur(db)
    seq = _sequence_publiee(db)

    # Créateur 1 crée une licence
    licence = svc.creer_licence(db, createur1, seq.id, "documentaire", True)

    # Créateur 2 essaie de payer
    try:
        client = _client(db, createur2)
        r = client.post(f"/licences/{licence.id}/paiement", json={"moyen": "carte"})
        assert r.status_code == 403
    finally:
        app.dependency_overrides.clear()


# ---------------------------------------------------------------------------
# Refus des données de carte (règle de sécurité)
# ---------------------------------------------------------------------------


def test_api_refuse_numero_de_carte(db):
    """L'API rejette tout champ numéro de carte avec 422."""
    createur = _utilisateur(db)
    seq = _sequence_publiee(db)
    licence = svc.creer_licence(db, createur, seq.id, "documentaire", True)

    try:
        client = _client(db, createur)
        r = client.post(
            f"/licences/{licence.id}/paiement",
            json={"moyen": "carte", "numero_carte": "4111111111111111"},
        )
        assert r.status_code == 422
        assert "bancaires refusées" in r.text or "numero_carte" in r.text
    finally:
        app.dependency_overrides.clear()


def test_schema_refuse_cvv():
    """Le schéma Pydantic rejette cvv et date_expiration."""
    from app.schemas.licences import DemandePaiement

    with pytest.raises(ValidationError):
        DemandePaiement.model_validate({"moyen": "carte", "cvv": "123"})


# ---------------------------------------------------------------------------
# Journal (règle 12)
# ---------------------------------------------------------------------------


def test_paiement_inscrit_au_journal(db):
    """Chaque paiement doit laisser une trace dans le journal immuable."""
    createur = _utilisateur(db)
    seq = _sequence_publiee(db)
    licence = svc.creer_licence(db, createur, seq.id, "documentaire", True)
    svc.payer_licence(db, createur, licence.id, "carte")

    lignes = db.query(Journal).filter_by(action="licence.payee").all()
    assert len(lignes) >= 1
    dernier = lignes[-1]
    assert dernier.details["simule"] is True
    assert dernier.details["montant_millimes"] == 90_000


# ---------------------------------------------------------------------------
# Flux complet via l'API
# ---------------------------------------------------------------------------


def test_devis_documentaire(db):
    """POST /licences/devis renvoie le récapitulatif complet."""
    seq = _sequence_publiee(db, 90_000)
    try:
        client = _client(db)
        r = client.post(
            "/licences/devis",
            json={"sequence_id": str(seq.id), "usage": "documentaire"},
        )
        assert r.status_code == 200
        d = r.json()
        assert d["prix_millimes"] == 90_000
        assert d["part_archiveur_millimes"] == 63_000
        assert d["part_eterna_millimes"] == 27_000
        assert d["territoire"] == "monde entier"
    finally:
        app.dependency_overrides.clear()


def test_devis_reseaux(db):
    """POST /licences/devis pour réseaux = 45 % du documentaire."""
    seq = _sequence_publiee(db, 90_000)
    try:
        client = _client(db)
        r = client.post(
            "/licences/devis",
            json={"sequence_id": str(seq.id), "usage": "reseaux"},
        )
        assert r.status_code == 200
        d = r.json()
        assert d["prix_millimes"] == 40_500
    finally:
        app.dependency_overrides.clear()


def test_devis_education_gratuit(db):
    """POST /licences/devis pour éducation = 0 DT."""
    seq = _sequence_publiee(db, 90_000)
    try:
        client = _client(db)
        r = client.post(
            "/licences/devis",
            json={"sequence_id": str(seq.id), "usage": "education"},
        )
        assert r.status_code == 200
        assert r.json()["prix_millimes"] == 0
    finally:
        app.dependency_overrides.clear()


def test_creation_et_paiement_complet(db):
    """Flux complet : devis → licence → paiement → journal."""
    createur = _utilisateur(db)
    seq = _sequence_publiee(db, 90_000)

    try:
        client = _client(db, createur)

        # Création
        r = client.post(
            "/licences",
            json={
                "sequence_id": str(seq.id),
                "usage": "documentaire",
                "conditions_acceptees": True,
            },
        )
        assert r.status_code == 201
        licence_id = r.json()["id"]

        # Paiement simulé
        r = client.post(
            f"/licences/{licence_id}/paiement",
            json={"moyen": "flouci"},
        )
        assert r.status_code == 200
        data = r.json()
        assert data["licence"]["statut"] == "active"
        assert data["facture"]["numero"].startswith("F-")

        # Détail pour la confirmation (B6) : titre de la séquence et numéro de facture
        r = client.get(f"/licences/{licence_id}")
        assert r.status_code == 200
        detail = r.json()
        assert detail["facture_numero"] == data["facture"]["numero"]
        assert detail["sequence_titre"] == seq.titre
        assert (
            detail["part_archiveur_millimes"] + detail["part_eterna_millimes"] == 90_000
        )

        # Journal
        lignes = db.query(Journal).filter_by(action="licence.payee").all()
        assert len(lignes) >= 1
    finally:
        app.dependency_overrides.clear()


def test_liste_licences_propres(db):
    """GET /licences renvoie seulement les licences du créateur connecté."""
    createur1 = _utilisateur(db)
    createur2 = _utilisateur(db)
    seq = _sequence_publiee(db)

    svc.creer_licence(db, createur1, seq.id, "documentaire", True)
    svc.creer_licence(db, createur2, seq.id, "reseaux", True)

    try:
        client = _client(db, createur1)
        r = client.get("/licences")
        assert r.status_code == 200
        ids = [licence["id"] for licence in r.json()]
        # Seulement la licence de createur1
        assert len(ids) == 1
    finally:
        app.dependency_overrides.clear()


def test_detail_licence_autre_createur_interdit(db):
    """GET /licences/{id} d'une licence appartenant à un autre → 403."""
    createur1 = _utilisateur(db)
    createur2 = _utilisateur(db)
    seq = _sequence_publiee(db)
    licence = svc.creer_licence(db, createur1, seq.id, "documentaire", True)

    try:
        client = _client(db, createur2)
        r = client.get(f"/licences/{licence.id}")
        assert r.status_code == 403
    finally:
        app.dependency_overrides.clear()


def test_creation_sans_conditions_acceptees(db):
    """Les conditions doivent être acceptées (422 sinon)."""
    createur = _utilisateur(db)
    seq = _sequence_publiee(db)
    try:
        client = _client(db, createur)
        r = client.post(
            "/licences",
            json={
                "sequence_id": str(seq.id),
                "usage": "documentaire",
                "conditions_acceptees": False,
            },
        )
        assert r.status_code == 422
    finally:
        app.dependency_overrides.clear()


# ---------------------------------------------------------------------------
# Documents PDF et éducation
# ---------------------------------------------------------------------------


def test_generer_attestation_pdf():
    """Génération de l'attestation en PDF (octets commençant par %PDF)."""
    from datetime import UTC, datetime

    from app.services.pdf import generer_attestation

    octets = generer_attestation(
        numero_licence="ETR-2026-00001",
        usage="documentaire",
        territoire="monde entier",
        debut=datetime.now(UTC),
        fin=None,
        prix_millimes=90_000,
        part_archiveur_millimes=63_000,
        part_eterna_millimes=27_000,
        sequence_titre="Médina de Tunis",
        createur_nom="Nadia",
    )
    assert isinstance(octets, bytes)
    assert octets.startswith(b"%PDF")


def test_generer_facture_pdf():
    """Génération de la facture en PDF (octets commençant par %PDF)."""
    from datetime import UTC, datetime

    from app.services.pdf import generer_facture

    octets = generer_facture(
        numero_facture="F-2026-00001",
        numero_licence="ETR-2026-00001",
        moyen="carte",
        montant_millimes=90_000,
        part_archiveur_millimes=63_000,
        part_eterna_millimes=27_000,
        createur_nom="Nadia",
        emise_le=datetime.now(UTC),
    )
    assert isinstance(octets, bytes)
    assert octets.startswith(b"%PDF")


def test_telechargement_pdf_via_api(db):
    """GET attestation.pdf et facture.pdf via l'API."""
    createur = _utilisateur(db)
    seq = _sequence_publiee(db, 90_000)
    licence = svc.creer_licence(db, createur, seq.id, "documentaire", True)
    svc.payer_licence(db, createur, licence.id, "flouci")

    try:
        client = _client(db, createur)
        r_att = client.get(f"/licences/{licence.id}/attestation.pdf")
        assert r_att.status_code == 200
        assert r_att.headers["content-type"] == "application/pdf"
        assert r_att.content.startswith(b"%PDF")

        r_fac = client.get(f"/licences/{licence.id}/facture.pdf")
        assert r_fac.status_code == 200
        assert r_fac.headers["content-type"] == "application/pdf"
        assert r_fac.content.startswith(b"%PDF")
    finally:
        app.dependency_overrides.clear()


def test_demande_education(db):
    """POST /licences/education crée une DemandeEducation en attente."""
    createur = _utilisateur(db)
    seq = _sequence_publiee(db)

    try:
        client = _client(db, createur)
        r = client.post(
            "/licences/education",
            data={
                "sequence_id": str(seq.id),
                "etablissement": "INSAT Tunis",
                "statut_personne": "Enseignant-chercheur",
                "projet": "Projet de recherche sur les archives francophones",
            },
        )
        assert r.status_code == 201
        data = r.json()
        assert data["decision"] == "en_attente"
        assert data["etablissement"] == "INSAT Tunis"
    finally:
        app.dependency_overrides.clear()


# ---------------------------------------------------------------------------
# Mon espace (B8) : licences détaillées, demandes éducation, factures
# ---------------------------------------------------------------------------


def test_mon_espace_licences_demandes_et_factures(db):
    """B8 : chaque créateur ne voit que ses licences, ses demandes et ses factures."""
    createur = _utilisateur(db)
    autre = _utilisateur(db)
    seq = _sequence_publiee(db, 90_000)
    licence = svc.creer_licence(db, createur, seq.id, "documentaire", True)
    svc.payer_licence(db, createur, licence.id, "carte")
    svc.creer_licence(db, autre, seq.id, "reseaux", True)
    svc.creer_demande_education(
        db, createur, seq.id, "Université de Tunis", "Enseignante", "Cours", None
    )
    try:
        client = _client(db, createur)
        licences = client.get("/licences").json()
        assert [x["id"] for x in licences] == [str(licence.id)]
        assert licences[0]["sequence_titre"] == seq.titre
        assert licences[0]["facture_numero"].startswith("F-")
        assert licences[0]["archiveur"]

        demandes = client.get("/licences/education").json()
        assert len(demandes) == 1
        assert demandes[0]["decision"] == "en_attente"
        assert demandes[0]["sequence_titre"] == seq.titre

        factures = client.get("/factures").json()
        assert len(factures) == 1
        assert factures[0]["montant_millimes"] == 90_000
        assert factures[0]["licence_id"] == str(licence.id)
    finally:
        app.dependency_overrides.clear()


# ---------------------------------------------------------------------------
# Justificatif éducation : stockage réel (S3 simulé) et refus
# ---------------------------------------------------------------------------


class _S3Simule:
    """Bucket en mémoire ; refuse d'écrire sur une clé existante (If-None-Match)."""

    def __init__(self) -> None:
        self.objets: dict[tuple[str, str], bytes] = {}

    def put_object(self, Bucket, Key, Body, IfNoneMatch=None, **_):  # noqa: N803
        if IfNoneMatch == "*" and (Bucket, Key) in self.objets:
            raise RuntimeError("PreconditionFailed")
        self.objets[(Bucket, Key)] = Body.read() if hasattr(Body, "read") else Body


@pytest.fixture
def s3(monkeypatch) -> _S3Simule:
    from app.services import stockage

    faux = _S3Simule()
    monkeypatch.setattr(stockage, "client", lambda: faux)
    monkeypatch.setattr(stockage, "_buckets_prets", lambda: True)
    return faux


PDF = b"%PDF-1.4\n% justificatif de test\n"


def _demande(client, sequence_id, fichier=None):
    return client.post(
        "/licences/education",
        data={
            "sequence_id": str(sequence_id),
            "etablissement": "INSAT Tunis",
            "statut_personne": "Étudiante",
            "projet": "Mémoire sur les archives orales",
        },
        files={"justificatif": fichier} if fichier else None,
    )


def test_justificatif_garde_intact_avec_les_originaux(db, s3):
    createur = _utilisateur(db)
    seq = _sequence_publiee(db)
    try:
        reponse = _demande(
            _client(db, createur),
            seq.id,
            ("../../carte etudiant.pdf", PDF, "application/pdf"),
        )
        assert reponse.status_code == 201, reponse.text
        [(bucket, cle)] = s3.objets
        assert bucket == "originaux"  # jamais avec les couches produites par l'IA
        assert s3.objets[(bucket, cle)] == PDF
        # Nom généré par le serveur : le nom envoyé n'apparaît pas dans la clé.
        assert cle.startswith(f"justificatifs/{createur.id}/")
        assert cle.endswith(".pdf")
        assert "carte" not in cle and ".." not in cle
        from app.models.licences import DemandeEducation

        demande = db.query(DemandeEducation).filter_by(createur_id=createur.id).one()
        assert demande.cle_justificatif == cle
    finally:
        app.dependency_overrides.clear()


def test_justificatif_au_mauvais_format_refuse(db, s3):
    createur = _utilisateur(db)
    seq = _sequence_publiee(db)
    try:
        client = _client(db, createur)
        # Annoncé PDF mais ce n'en est pas un.
        faux_pdf = _demande(client, seq.id, ("j.pdf", b"MZ\x90\x00", "application/pdf"))
        assert faux_pdf.status_code == 415
        texte = _demande(client, seq.id, ("j.txt", b"bonjour", "text/plain"))
        assert texte.status_code == 415
        assert s3.objets == {}
    finally:
        app.dependency_overrides.clear()


def test_rien_n_est_stocke_pour_une_sequence_invisible(db, s3):
    createur = _utilisateur(db)
    seq = _sequence_publiee(db)
    seq.statut = "bloquee"
    db.flush()
    try:
        reponse = _demande(
            _client(db, createur), seq.id, ("j.pdf", PDF, "application/pdf")
        )
        assert reponse.status_code == 404
        assert s3.objets == {}
    finally:
        app.dependency_overrides.clear()


# ---------------------------------------------------------------------------
# Règle 10 : un retrait arrivé entre la licence et le paiement bloque le paiement
# ---------------------------------------------------------------------------


def test_paiement_refuse_apres_une_demande_de_retrait(db):
    from app.models import DemandeRetrait
    from app.models.licences import Facture, Licence

    createur = _utilisateur(db)
    seq = _sequence_publiee(db)
    licence = svc.creer_licence(db, createur, seq.id, "documentaire", True)
    db.add(
        DemandeRetrait(
            sequence_id=seq.id,
            qui="personne",
            message="Je n'ai pas donné mon accord.",
            statut="a_decider",
        )
    )
    db.flush()
    try:
        reponse = _client(db, createur).post(
            f"/licences/{licence.id}/paiement", json={"moyen": "carte"}
        )
        assert reponse.status_code == 409
        assert "plus disponible" in reponse.json()["detail"]
        db.refresh(licence)
        assert db.get(Licence, licence.id).statut == "en_attente"
        assert db.query(Facture).filter_by(licence_id=licence.id).count() == 0
    finally:
        app.dependency_overrides.clear()


def test_numeros_de_licence_sans_doublon(db):
    createur = _utilisateur(db)
    seq = _sequence_publiee(db)
    numeros = {
        svc.creer_licence(db, createur, seq.id, "documentaire", True).numero
        for _ in range(3)
    }
    assert len(numeros) == 3


# ---------------------------------------------------------------------------
# Demande éducation envoyée (B9)
# ---------------------------------------------------------------------------


def test_detail_demande_education_succes(db):
    """GET /licences/education/{id} renvoie le détail pour son auteur (B9)."""
    createur = _utilisateur(db)
    seq = _sequence_publiee(db)

    try:
        client = _client(db, createur)
        r_post = client.post(
            "/licences/education",
            data={
                "sequence_id": str(seq.id),
                "etablissement": "Université de Tunis",
                "statut_personne": "Enseignante",
                "projet": "Cours d'histoire",
            },
        )
        assert r_post.status_code == 201
        demande_id = r_post.json()["id"]

        r_get = client.get(f"/licences/education/{demande_id}")
        assert r_get.status_code == 200
        detail = r_get.json()
        assert detail["id"] == demande_id
        assert detail["sequence_titre"] == seq.titre
        assert detail["decision"] == "en_attente"
        assert detail["etablissement"] == "Université de Tunis"

        # Liste des demandes
        r_liste = client.get("/licences/education")
        assert r_liste.status_code == 200
        liste = r_liste.json()
        assert len(liste) >= 1
        assert any(d["id"] == demande_id for d in liste)
    finally:
        app.dependency_overrides.clear()


def test_detail_demande_education_autre_createur_interdit(db):
    """GET /licences/education/{id} par un autre utilisateur renvoie 403."""
    createur = _utilisateur(db)
    autre = _utilisateur(db)
    seq = _sequence_publiee(db)

    try:
        client_aut = _client(db, createur)
        r_post = client_aut.post(
            "/licences/education",
            data={
                "sequence_id": str(seq.id),
                "etablissement": "Lycée pilote",
                "statut_personne": "Professeur",
                "projet": "Histoire moderne",
            },
        )
        demande_id = r_post.json()["id"]

        client_autre = _client(db, autre)
        r_autre = client_autre.get(f"/licences/education/{demande_id}")
        assert r_autre.status_code == 403
    finally:
        app.dependency_overrides.clear()


def test_detail_demande_education_introuvable(db):
    """GET /licences/education/{id} avec id inconnu renvoie 404."""
    createur = _utilisateur(db)
    import uuid

    try:
        client = _client(db, createur)
        r = client.get(f"/licences/education/{uuid.uuid4()}")
        assert r.status_code == 404
    finally:
        app.dependency_overrides.clear()


# ---------------------------------------------------------------------------
# Licence éducation : un an, expiration, renouvellement
# ---------------------------------------------------------------------------


def test_devis_education_valable_un_an(db):
    seq = _sequence_publiee(db, 90_000)
    try:
        r = _client(db).post(
            "/licences/devis", json={"sequence_id": str(seq.id), "usage": "education"}
        )
        devis = r.json()
        from datetime import datetime

        debut = datetime.fromisoformat(devis["debut"])
        fin = datetime.fromisoformat(devis["fin"])
        assert (fin - debut).days == 365
        assert "1 an" in devis["comprend"]
    finally:
        app.dependency_overrides.clear()


def _licence_education(db, createur, seq, jours_restants: float):
    """Licence éducation active dont la fin tombe dans ``jours_restants`` jours."""
    from datetime import UTC, datetime, timedelta

    licence = svc.creer_licence(db, createur, seq.id, "education", True)
    licence.statut = "active"
    maintenant = datetime.now(UTC)
    licence.debut = maintenant - timedelta(days=365 - jours_restants)
    licence.fin = maintenant + timedelta(days=jours_restants)
    db.flush()
    return licence


def test_licence_education_expiree_a_la_lecture_et_journalisee(db):
    from sqlalchemy import select

    createur = _utilisateur(db)
    seq = _sequence_publiee(db)
    licence = _licence_education(db, createur, seq, jours_restants=-1)
    try:
        r = _client(db, createur).get("/licences")
        ligne = next(x for x in r.json() if x["id"] == str(licence.id))
        assert ligne["statut"] == "expiree"
        assert ligne["renouvelable"] is True
        assert db.scalar(
            select(Journal).where(
                Journal.action == "licence.expiree",
                Journal.objet_id == str(licence.id),
            )
        )
    finally:
        app.dependency_overrides.clear()


def test_licence_education_renouvelable_dans_les_30_derniers_jours(db):
    createur = _utilisateur(db)
    seq = _sequence_publiee(db)
    bientot = _licence_education(db, createur, seq, jours_restants=10)
    loin = _licence_education(db, createur, seq, jours_restants=200)
    assert svc.renouvelable(bientot) is True
    assert svc.renouvelable(loin) is False
    assert bientot.statut == loin.statut == "active"


def test_licence_payante_jamais_renouvelable_par_demande(db):
    createur = _utilisateur(db)
    seq = _sequence_publiee(db)
    licence = svc.creer_licence(db, createur, seq.id, "reseaux", True)
    licence.statut = "expiree"
    assert svc.renouvelable(licence) is False


def test_telechargement_refuse_apres_expiration(db):
    from app.services import telechargement

    createur = _utilisateur(db)
    seq = _sequence_publiee(db)
    licence = _licence_education(db, createur, seq, jours_restants=-1)
    with pytest.raises(telechargement.TelechargementRefuse, match="expiré"):
        telechargement.verifier_droit(licence)
    svc.marquer_expirees(db, createur.id)
    assert licence.statut == "expiree"
    with pytest.raises(telechargement.TelechargementRefuse, match="se renouvelle"):
        telechargement.verifier_droit(licence)


# ---------------------------------------------------------------------------
# Licence éducation refusée par l'archiveur au dépôt
# ---------------------------------------------------------------------------


def _sans_education(db: Session, prix_millimes: int = 90_000) -> Sequence:
    from app.models import Archive

    seq = _sequence_publiee(db, prix_millimes)
    db.get(Archive, seq.archive_id).education_gratuite = False
    db.flush()
    return seq


def test_education_fermee_refusee_partout(db):
    """Devis, licence et demande éducation refusés ; les usages payants restent ouverts."""
    createur = _utilisateur(db)
    seq = _sans_education(db)
    try:
        client = _client(db, createur)
        devis = client.post(
            "/licences/devis", json={"sequence_id": str(seq.id), "usage": "education"}
        )
        assert devis.status_code == 409
        assert "ne propose pas de licence éducation" in devis.json()["detail"]
        demande = client.post(
            "/licences/education",
            data={
                "sequence_id": str(seq.id),
                "etablissement": "INSAT Tunis",
                "statut_personne": "Enseignant-chercheur",
                "projet": "Projet de recherche",
            },
        )
        assert demande.status_code == 409
        payant = client.post(
            "/licences/devis",
            json={"sequence_id": str(seq.id), "usage": "documentaire"},
        )
        assert payant.status_code == 200, payant.text
    finally:
        app.dependency_overrides.clear()
    with pytest.raises(svc.EducationFermee):
        svc.creer_licence(db, createur, seq.id, "education", True)


def test_fiche_et_recherche_suivent_le_choix(db):
    from app.services import recherche

    ouverte, fermee = _sequence_publiee(db), _sans_education(db)
    try:
        client = _client(db, _utilisateur(db))
        assert (
            client.get(f"/sequences/{ouverte.id}").json()["gratuit_education"] is True
        )
        assert (
            client.get(f"/sequences/{fermee.id}").json()["gratuit_education"] is False
        )
    finally:
        app.dependency_overrides.clear()
    conditions, _ = recherche._conditions(recherche.Filtres(usage="education"))
    assert "a.education_gratuite" in conditions
