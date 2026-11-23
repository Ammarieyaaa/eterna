"""Vérification et signature de l'archiveur (P-07)."""

import time
import uuid
from collections.abc import Iterator

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select, text
from sqlalchemy.orm import Session

from app.api import archives as api_archives
from app.api import comptes as api_comptes
from app.api import licences as api_licences
from app.api import recherche as api_recherche
from app.api import sequences as api_sequences
from app.core.db import get_db
from app.core.limiter import limiter
from app.core.security import utilisateur_courant
from app.main import app
from app.models import (
    AccordPersonne,
    Archive,
    Attestation,
    Journal,
    Segment,
    Sequence,
    SousTitre,
    Utilisateur,
)
from app.services import signature
from app.services.signature import MagasinMemoire, attestation_intacte

TOUTES = ["sequences", "titres", "transcription", "sous_titres", "droits", "prix"]


def _utilisateur(db: Session, role: str = "archiveur") -> Utilisateur:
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


def archive_a_verifier(
    db: Session,
    archiveur: Utilisateur,
    *,
    sous_titres: bool = False,
    sans_parole: tuple[int, ...] = (),
) -> Archive:
    """Archive préparée : 3 séquences de 20 s, 2 segments chacune, droits détenus."""
    archive = Archive(
        proprietaire_id=archiveur.id,
        titre="Médina de Tunis, 1990",
        lieu="Tunis, Tunisie",
        annee=1990,
        langues=["derja"],
        cle_original="originaux/x.mp4",
        empreinte_sha256="a" * 64,
        statut="a_verifier",
        droits_detenus=True,
        accord_personnes=True,
        options_ia={
            "sequences": True,
            "titres": True,
            "sous_titres": True,
            "prix": True,
        },
    )
    db.add(archive)
    db.flush()
    for n in range(3):
        sequence = Sequence(
            archive_id=archive.id,
            numero=n + 1,
            debut_s=20.0 * n,
            fin_s=20.0 * (n + 1),
            titre=f"Séquence {n + 1}",
            prix_documentaire_millimes=60000 + 30000 * n,
        )
        db.add(sequence)
        db.flush()
        for k in range(2):
            db.add(
                Segment(
                    archive_id=archive.id,
                    sequence_id=sequence.id,
                    debut_s=20.0 * n + 10 * k,
                    fin_s=20.0 * n + 10 * k + 8,
                    texte=f"parole {n}-{k}",
                    langue="derja",
                )
            )
        if sous_titres and n not in sans_parole:
            db.add(
                SousTitre(
                    sequence_id=sequence.id,
                    langue="fr",
                    debut_s=20.0 * n,
                    fin_s=20.0 * n + 8,
                    texte=f"traduction {n}",
                )
            )
    db.flush()
    return archive


def _sequences(db, archive):
    return list(
        db.scalars(
            select(Sequence)
            .where(Sequence.archive_id == archive.id)
            .order_by(Sequence.debut_s)
        )
    )


@pytest.fixture
def magasin() -> MagasinMemoire:
    return MagasinMemoire()


@pytest.fixture
def connecte(db: Session, magasin, monkeypatch) -> Iterator:
    monkeypatch.setattr(signature.settings, "mode_demo", True)
    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[api_archives.magasin_codes] = lambda: magasin
    limiter.reset()

    def _client(utilisateur: Utilisateur) -> TestClient:
        app.dependency_overrides[utilisateur_courant] = lambda: utilisateur
        return TestClient(app)

    try:
        yield _client
    finally:
        app.dependency_overrides.clear()
        limiter.reset()


def _signer(client, archive, code, **champs):
    corps = {"certifie": True, "nom_complet": "Amel Haddad", "code": code} | champs
    return client.post(f"/archives/{archive.id}/signature", json=corps)


def _code(client, archive) -> str:
    reponse = client.post(f"/archives/{archive.id}/signature/code")
    assert reponse.status_code == 201, reponse.text
    corps = reponse.json()
    assert corps["mode_demo"] is True
    assert corps["message"] == "Mode démo : code simulé"
    return corps["code"]


def _tout_valider(client, archive, etapes=None):
    reponse = client.post(
        f"/archives/{archive.id}/verification",
        json={"etapes": etapes or [e for e in TOUTES if e != "sous_titres"]},
    )
    assert reponse.status_code == 200, reponse.text
    return reponse.json()


# --- Étapes ---------------------------------------------------------------------------


def test_signature_refusee_tant_que_les_etapes_ne_sont_pas_validees(db, connecte):
    archiveur = _utilisateur(db)
    archive = archive_a_verifier(db, archiveur)
    client = connecte(archiveur)

    etat = client.get(f"/archives/{archive.id}/verification").json()
    assert [e["etape"] for e in etat["etapes"]] == TOUTES
    assert etat["signature_possible"] is False
    # Aucun sous-titre produit : l'étape n'est pas exigée, et le dit.
    sous_titres = next(e for e in etat["etapes"] if e["etape"] == "sous_titres")
    assert sous_titres["requise"] is False

    reponse = _signer(client, archive, _code(client, archive))
    assert reponse.status_code == 409
    assert set(reponse.json()["detail"]["etapes_manquantes"]) == {
        "sequences",
        "titres",
        "transcription",
        "droits",
        "prix",
    }
    assert all(s.statut == "brouillon" for s in _sequences(db, archive))


def test_signature_refusee_tant_que_les_sous_titres_ne_sont_pas_relus(db, connecte):
    archiveur = _utilisateur(db)
    archive = archive_a_verifier(db, archiveur, sous_titres=True)
    client = connecte(archiveur)
    _tout_valider(client, archive, TOUTES)

    reponse = _signer(client, archive, _code(client, archive))
    assert reponse.status_code == 409
    assert reponse.json()["detail"]["etapes_manquantes"] == ["sous_titres"]

    for sequence in _sequences(db, archive):
        lignes = client.get(f"/sequences/{sequence.id}/sous-titres").json()
        corrige = client.patch(
            f"/sequences/{sequence.id}/sous-titres",
            json={"lignes": [{"id": lignes[0]["id"], "texte": "Traduction relue"}]},
        )
        assert corrige.json()[0]["relu"] is True

    assert _signer(client, archive, _code(client, archive)).status_code == 201


def test_sequence_sans_sous_titres_ne_bloque_pas_l_etape(db, connecte):
    """La séquence 2 n'a aucune parole : C7 ne la montre pas, elle ne doit pas bloquer."""
    archiveur = _utilisateur(db)
    archive = archive_a_verifier(db, archiveur, sous_titres=True, sans_parole=(1,))
    client = connecte(archiveur)
    _tout_valider(client, archive, [e for e in TOUTES if e != "sous_titres"])
    sequences = _sequences(db, archive)

    # Comme C7 : on relit puis valide seulement les séquences qui ont des sous-titres.
    for sequence in (sequences[0], sequences[2]):
        lignes = client.get(f"/sequences/{sequence.id}/sous-titres").json()
        client.patch(
            f"/sequences/{sequence.id}/sous-titres",
            json={"lignes": [{"id": lignes[0]["id"], "texte": "Traduction relue"}]},
        )
        client.patch(
            f"/sequences/{sequence.id}", json={"valide": {"sous_titres": True}}
        )

    etat = client.get(f"/archives/{archive.id}/verification").json()
    etape = next(e for e in etat["etapes"] if e["etape"] == "sous_titres")
    assert etape["validee"] is True
    assert _signer(client, archive, _code(client, archive)).status_code == 201


def test_sequence_sous_titree_non_validee_bloque_encore(db, connecte):
    archiveur = _utilisateur(db)
    archive = archive_a_verifier(db, archiveur, sous_titres=True, sans_parole=(1,))
    client = connecte(archiveur)
    _tout_valider(client, archive, [e for e in TOUTES if e != "sous_titres"])
    sequence = _sequences(db, archive)[0]
    lignes = client.get(f"/sequences/{sequence.id}/sous-titres").json()
    client.patch(
        f"/sequences/{sequence.id}/sous-titres",
        json={"lignes": [{"id": lignes[0]["id"], "texte": "Traduction relue"}]},
    )
    client.patch(f"/sequences/{sequence.id}", json={"valide": {"sous_titres": True}})

    reponse = _signer(client, archive, _code(client, archive))
    assert reponse.status_code == 409
    assert reponse.json()["detail"]["etapes_manquantes"] == ["sous_titres"]


def test_validation_par_sequence_avec_patch(db, connecte):
    archiveur = _utilisateur(db)
    archive = archive_a_verifier(db, archiveur)
    client = connecte(archiveur)
    premiere = _sequences(db, archive)[0]

    reponse = client.patch(
        f"/sequences/{premiere.id}",
        json={"titre": "Le souk à l'aube", "valide": {"titres": True}},
    )
    assert reponse.status_code == 200
    assert reponse.json()["titre"] == "Le souk à l'aube"
    assert reponse.json()["validations"] == ["titres"]
    etat = client.get(f"/archives/{archive.id}/verification").json()
    titres = next(e for e in etat["etapes"] if e["etape"] == "titres")
    assert titres["validee"] is False  # les deux autres séquences restent à valider


# --- Code -----------------------------------------------------------------------------


def test_mauvais_code_puis_sixieme_essai(db, connecte):
    archiveur = _utilisateur(db)
    archive = archive_a_verifier(db, archiveur)
    client = connecte(archiveur)
    _tout_valider(client, archive)
    bon = _code(client, archive)
    faux = f"{(int(bon) + 1) % 10**6:06d}"

    for _ in range(5):
        reponse = _signer(client, archive, faux)
        assert reponse.status_code == 400
        assert reponse.json()["detail"] == "Code incorrect."
    # 6ᵉ essai : refusé même avec le bon code.
    assert _signer(client, archive, bon).status_code == 429
    assert archive.statut == "a_verifier"


def test_code_expire(db, connecte, magasin):
    archiveur = _utilisateur(db)
    archive = archive_a_verifier(db, archiveur)
    client = connecte(archiveur)
    _tout_valider(client, archive)
    code = _code(client, archive)
    for cle, (valeur, _) in list(magasin.valeurs.items()):
        magasin.valeurs[cle] = (valeur, time.time() - 1)

    reponse = _signer(client, archive, code)
    assert reponse.status_code == 400
    assert "expiré" in reponse.json()["detail"]


def test_sans_mode_demo_pas_de_code(db, connecte, monkeypatch):
    monkeypatch.setattr(signature.settings, "mode_demo", False)
    archiveur = _utilisateur(db)
    archive = archive_a_verifier(db, archiveur)
    reponse = connecte(archiveur).post(f"/archives/{archive.id}/signature/code")
    assert reponse.status_code == 503


def test_case_non_cochee_refusee(db, connecte):
    archiveur = _utilisateur(db)
    archive = archive_a_verifier(db, archiveur)
    client = connecte(archiveur)
    _tout_valider(client, archive)
    reponse = _signer(client, archive, _code(client, archive), certifie=False)
    assert reponse.status_code == 409


# --- Publication ------------------------------------------------------------------------


def test_publication_blocage_attestation_et_journal(db, connecte):
    archiveur = _utilisateur(db)
    archive = archive_a_verifier(db, archiveur)
    client = connecte(archiveur)
    s1, s2, s3 = _sequences(db, archive)
    client.patch(
        f"/sequences/{s2.id}/accords",
        json={"personnes": [{"description": "Vendeuse", "statut": "manquant"}]},
    )
    client.patch(
        f"/sequences/{s3.id}/accords",
        json={"personnes": [{"description": "Enfant", "statut": "accord"}]},
    )
    _tout_valider(client, archive)

    reponse = _signer(client, archive, _code(client, archive))

    assert reponse.status_code == 201, reponse.text
    corps = reponse.json()
    db.refresh(s1), db.refresh(s2), db.refresh(s3), db.refresh(archive)
    assert (s1.statut, s3.statut) == ("publiee", "publiee")
    assert (s2.statut, s2.motif_blocage) == ("bloquee", "accord manquant")
    assert archive.statut == "publiee"

    texte = corps["texte_engagement"]
    assert texte.startswith("« Je, Amel Haddad, au nom de « Fonds Mémoire du Sud »,")
    assert "ces 2 séquences" in texte
    assert "fixer moi-même ces prix" in texte
    assert corps["recapitulatif"]["sequences_bloquees"] == [
        {"id": str(s2.id), "motif": "accord manquant"}
    ]
    assert corps["recapitulatif"]["prix_millimes"] == {"min": 60000, "max": 120000}

    attestation = db.get(Attestation, uuid.UUID(corps["attestation_id"]))
    db.refresh(attestation)  # relu depuis la base (aller-retour JSONB)
    assert attestation_intacte(attestation)
    attestation.recapitulatif = {**attestation.recapitulatif, "signe_le": "falsifié"}
    assert not attestation_intacte(attestation)

    ligne = db.scalars(
        select(Journal).where(
            Journal.objet_id == str(archive.id), Journal.action == "archive.signature"
        )
    ).one()
    assert ligne.details["empreinte_recapitulatif"] == corps["empreinte_sha256"]

    visibles = set(db.scalars(text("SELECT id FROM sequences_visibles")))
    assert {s1.id, s3.id} <= visibles
    assert s2.id not in visibles

    # Une archive publiée ne se signe pas deux fois et ne se modifie plus.
    assert _signer(client, archive, "123456").status_code == 409
    assert client.patch(f"/sequences/{s1.id}", json={"titre": "x"}).status_code == 409


# --- Propriété ------------------------------------------------------------------------


def test_un_autre_archiveur_recoit_404(db, connecte):
    archive = archive_a_verifier(db, _utilisateur(db))
    sequence = _sequences(db, archive)[0]
    autre = connecte(_utilisateur(db))

    assert autre.get(f"/archives/{archive.id}/verification").status_code == 404
    assert autre.get(f"/archives/{archive.id}/sequences").status_code == 404
    assert autre.post(f"/archives/{archive.id}/signature/code").status_code == 404
    assert (
        autre.post(
            f"/archives/{archive.id}/signature",
            json={"certifie": True, "nom_complet": "X", "code": "000000"},
        ).status_code
        == 404
    )
    assert (
        autre.patch(f"/sequences/{sequence.id}", json={"titre": "x"}).status_code == 404
    )
    assert autre.delete(f"/sequences/{sequence.id}").status_code == 404


# --- Aucune route ne publie sans signature ----------------------------------------------


def test_aucune_route_ne_publie_sans_signature(db, connecte):
    archiveur = _utilisateur(db)
    archive = archive_a_verifier(db, archiveur)
    sequences = _sequences(db, archive)
    client = connecte(archiveur)
    valeurs = {
        "archive_id": str(archive.id),
        "sequence_id": str(sequences[0].id),
        # Routes de P-09 (paiement d'une licence) : un identifiant quelconque suffit ici.
        "licence_id": str(uuid.uuid4()),
    }
    tentative = {
        "statut": "publiee",
        "etapes": TOUTES,
        "ids": [str(sequences[1].id), str(sequences[2].id)],
        "valide": dict.fromkeys(TOUTES, True),
        "a_s": 5,
        "personnes": [],
        "lignes": [],
    }
    essayees = 0
    for module in (
        api_archives,
        api_sequences,
        api_recherche,
        api_licences,
        api_comptes,
    ):
        for route in module.router.routes:
            methodes = set(getattr(route, "methods", set())) - {"GET", "HEAD"}
            if not methodes or route.path == "/archives/{archive_id}/signature":
                continue
            chemin = route.path.format(**valeurs)
            for methode in methodes:
                client.request(methode, chemin, json=tentative)
                essayees += 1
                publiees = db.scalar(
                    text(
                        "SELECT count(*) FROM sequence WHERE archive_id = :a AND statut = 'publiee'"
                    ),
                    {"a": archive.id},
                )
                assert publiees == 0, f"{methode} {route.path} a publié une séquence"
    assert essayees >= 8
    # Le parcours a pu supprimer ou fusionner des séquences : on en prend une qui reste.
    restante = _sequences(db, archive)[0]
    assert (
        client.patch(
            f"/sequences/{restante.id}", json={"statut": "publiee"}
        ).status_code
        == 422
    )


# --- Séquences (C5) ---------------------------------------------------------------------


def test_fusion_recoupe_suppression(db, connecte):
    archiveur = _utilisateur(db)
    archive = archive_a_verifier(db, archiveur)
    client = connecte(archiveur)
    s1, s2, s3 = _sequences(db, archive)
    client.post(f"/archives/{archive.id}/verification", json={"etapes": ["sequences"]})

    # Seules deux voisines peuvent fusionner.
    pas_voisines = client.post(
        f"/archives/{archive.id}/sequences/fusion",
        json={"ids": [str(s1.id), str(s3.id)]},
    )
    assert pas_voisines.status_code == 409
    fusion = client.post(
        f"/archives/{archive.id}/sequences/fusion",
        json={"ids": [str(s1.id), str(s2.id)]},
    ).json()
    assert (fusion["debut_s"], fusion["fin_s"], fusion["numero"]) == (0.0, 40.0, 1)
    assert fusion["validations"] == []  # contenu changé : à revalider
    assert db.query(Segment).filter_by(sequence_id=s1.id).count() == 4

    recoupe = client.post(f"/sequences/{s1.id}/recoupe", json={"a_s": 25})
    assert recoupe.status_code == 201
    nouvelle = recoupe.json()
    assert (nouvelle["debut_s"], nouvelle["fin_s"], nouvelle["numero"]) == (
        25.0,
        40.0,
        2,
    )
    # Seuls les segments qui commencent après la coupe passent dans la nouvelle.
    assert (
        db.query(Segment).filter_by(sequence_id=uuid.UUID(nouvelle["id"])).count() == 1
    )
    assert (
        client.post(f"/sequences/{s1.id}/recoupe", json={"a_s": 99}).status_code == 409
    )

    assert client.delete(f"/sequences/{s3.id}").status_code == 204
    # La transcription reste, rattachée à l'archive seule.
    orphelins = db.query(Segment).filter_by(archive_id=archive.id, sequence_id=None)
    assert orphelins.count() == 2
    numeros = [s.numero for s in _sequences(db, archive)]
    assert numeros == [1, 2]


def test_accords_ajout_modification_retrait(db, connecte):
    archiveur = _utilisateur(db)
    archive = archive_a_verifier(db, archiveur)
    sequence = _sequences(db, archive)[0]
    client = connecte(archiveur)

    resume = client.patch(
        f"/sequences/{sequence.id}/accords",
        json={
            "personnes": [
                {"description": "Vendeuse", "statut": "manquant"},
                {"description": "Enfant", "statut": "accord"},
            ]
        },
    ).json()
    vendeuse = next(a for a in resume["accords"] if a["description"] == "Vendeuse")
    resume = client.patch(
        f"/sequences/{sequence.id}/accords",
        json={
            "personnes": [
                {"id": vendeuse["id"], "description": "Vendeuse", "statut": "accord"}
            ]
        },
    ).json()
    assert resume["accords"] == [
        {"id": vendeuse["id"], "description": "Vendeuse", "statut": "accord"}
    ]
    assert db.query(AccordPersonne).filter_by(sequence_id=sequence.id).count() == 1


def test_sous_titres_avec_le_texte_original_au_meme_moment(db, connecte):
    """C7 : chaque ligne de sous-titre porte l'original prononcé au même moment."""
    archiveur = _utilisateur(db)
    archive = archive_a_verifier(db, archiveur, sous_titres=True)
    client = connecte(archiveur)
    premiere = _sequences(db, archive)[0]

    lignes = client.get(f"/sequences/{premiere.id}/sous-titres").json()
    assert lignes[0]["texte"] == "traduction 0"
    assert lignes[0]["original"] == "parole 0-0"
    assert lignes[0]["langue_originale"] == "derja"
    assert lignes[0]["mots_incertains"] == []


# --- Texte d'engagement (mêmes textes que le test C10 de l'interface) ----------------


@pytest.mark.parametrize(
    ("organisation", "nombre", "relus", "prix", "attendu"),
    [
        (
            None,
            1,
            ["la transcription"],
            False,
            "« Je, Amel Haddad, certifie avoir relu la transcription de cette séquence, "
            "détenir les droits de cette archive, disposer de l'accord des personnes "
            "filmées. J'assume la responsabilité de ces informations. »",
        ),
        (
            "Fonds Mémoire du Sud",
            10,
            ["les titres, les descriptions", "la transcription", "les sous-titres"],
            True,
            "« Je, Amel Haddad, au nom de « Fonds Mémoire du Sud », certifie avoir relu "
            "les titres, les descriptions, la transcription et les sous-titres de ces 10 "
            "séquences, détenir les droits de cette archive, disposer de l'accord des "
            "personnes filmées et fixer moi-même ces prix. J'assume la responsabilité de "
            "ces informations. »",
        ),
    ],
)
def test_texte_engagement(organisation, nombre, relus, prix, attendu):
    assert (
        signature.texte_engagement("Amel Haddad", organisation, nombre, relus, prix)
        == attendu
    )


def test_texte_engagement_aucune_sequence_publiee():
    texte = signature.texte_engagement(
        "Amel Haddad", None, 0, ["la transcription"], False
    )
    assert "avoir relu la transcription de cette archive," in texte
    assert "0 séquence" not in texte


# --- Archive publiée (C11) -------------------------------------------------------------


def _archive_signee(db, connecte):
    """Archive signée par `Amel Haddad` ; la séquence 2 reste bloquée faute d'accord."""
    archiveur = _utilisateur(db)
    archive = archive_a_verifier(db, archiveur)
    client = connecte(archiveur)
    _, s2, _ = _sequences(db, archive)
    client.patch(
        f"/sequences/{s2.id}/accords",
        json={"personnes": [{"description": "Client du café", "statut": "manquant"}]},
    )
    _tout_valider(client, archive)
    reponse = _signer(client, archive, _code(client, archive))
    assert reponse.status_code == 201, reponse.text
    return archiveur, archive, client, s2, reponse.json()


def test_attestation_404_tant_que_l_archive_n_est_pas_signee(db, connecte):
    archiveur = _utilisateur(db)
    archive = archive_a_verifier(db, archiveur)
    client = connecte(archiveur)

    for chemin in ("attestation", "attestation.pdf"):
        reponse = client.get(f"/archives/{archive.id}/{chemin}")
        assert reponse.status_code == 404
        assert "pas encore été signée" in reponse.json()["detail"]


def test_attestation_apres_signature(db, connecte):
    _, archive, client, s2, signe = _archive_signee(db, connecte)

    reponse = client.get(f"/archives/{archive.id}/attestation")

    assert reponse.status_code == 200, reponse.text
    corps = reponse.json()
    assert corps["attestation_id"] == signe["attestation_id"]
    assert corps["archive"] == {"id": str(archive.id), "titre": "Médina de Tunis, 1990"}
    assert corps["nom_complet"] == "Amel Haddad"
    assert corps["signe_le"] == signe["signe_le"]
    assert corps["empreinte_sha256"] == signe["empreinte_sha256"]
    assert corps["intacte"] is True
    assert corps["sequences_publiees"] == 2
    assert corps["sequences_bloquees"] == [
        {
            "id": str(s2.id),
            "numero": 2,
            "titre": "Séquence 2",
            "motif": "accord manquant",
            "accords_manquants": [
                {"description": "Client du café", "statut": "manquant"}
            ],
        }
    ]


def test_attestation_falsifiee_n_est_plus_intacte(db, connecte):
    _, archive, client, _, signe = _archive_signee(db, connecte)
    attestation = db.get(Attestation, uuid.UUID(signe["attestation_id"]))
    attestation.recapitulatif = {**attestation.recapitulatif, "signe_le": "falsifié"}
    db.flush()

    assert client.get(f"/archives/{archive.id}/attestation").json()["intacte"] is False


def test_attestation_ne_modifie_rien(db, connecte):
    # Règles 9 et 12 : la lecture n'ajoute ni ne change aucune ligne.
    _, archive, client, _, _ = _archive_signee(db, connecte)
    avant = (
        db.scalar(text("SELECT count(*) FROM attestation")),
        db.scalar(text("SELECT count(*) FROM journal")),
    )

    client.get(f"/archives/{archive.id}/attestation")
    client.get(f"/archives/{archive.id}/attestation.pdf")

    assert (
        db.scalar(text("SELECT count(*) FROM attestation")),
        db.scalar(text("SELECT count(*) FROM journal")),
    ) == avant


def test_attestation_pdf(db, connecte):
    _, archive, client, _, signe = _archive_signee(db, connecte)

    reponse = client.get(f"/archives/{archive.id}/attestation.pdf")

    assert reponse.status_code == 200, reponse.text
    assert reponse.headers["content-type"] == "application/pdf"
    assert "attachment" in reponse.headers["content-disposition"]
    assert reponse.content.startswith(b"%PDF")
    assert signe["empreinte_sha256"]


@pytest.mark.parametrize("chemin", ["attestation", "attestation.pdf"])
def test_attestation_reservee_au_proprietaire(db, connecte, chemin):
    _, archive, _, _, _ = _archive_signee(db, connecte)

    # Un autre archiveur, et même l'équipe Eterna : 404, comme pour la signature.
    for autre in (_utilisateur(db), _utilisateur(db, "admin")):
        client = connecte(autre)
        assert client.get(f"/archives/{archive.id}/{chemin}").status_code == 404


@pytest.mark.parametrize("chemin", ["attestation", "attestation.pdf"])
def test_attestation_sans_session_refusee(db, connecte, chemin):
    _, archive, _, _, _ = _archive_signee(db, connecte)
    app.dependency_overrides.pop(utilisateur_courant, None)

    assert TestClient(app).get(f"/archives/{archive.id}/{chemin}").status_code == 401


def test_attestation_archive_inconnue_404(db, connecte):
    client = connecte(_utilisateur(db))
    assert client.get(f"/archives/{uuid.uuid4()}/attestation").status_code == 404


# --- Code envoyé par e-mail (SMTP configuré) ------------------------------------


@pytest.fixture
def boite(monkeypatch):
    """SMTP « configuré », mais les e-mails sont gardés ici : rien ne part vraiment."""
    from app.services import courriel

    envoyes: list[tuple[str, str, str]] = []
    for nom, valeur in {
        "smtp_hote": "smtp.exemple.org",
        "smtp_utilisateur": "eterna@exemple.org",
        "smtp_mot_de_passe": "secret-de-test",
    }.items():
        monkeypatch.setattr(courriel.settings, nom, valeur)
    monkeypatch.setattr(
        courriel, "envoyer", lambda a, sujet, texte: envoyes.append((a, sujet, texte))
    )
    return envoyes


def test_code_par_courriel_jamais_renvoye_a_l_ecran(db, connecte, boite):
    import re

    archiveur = _utilisateur(db)
    archive = archive_a_verifier(db, archiveur)
    client = connecte(archiveur)
    _tout_valider(client, archive, TOUTES)
    reponse = client.post(f"/archives/{archive.id}/signature/code")
    assert reponse.status_code == 201
    corps = reponse.json()
    # Même en MODE_DEMO : avec l'e-mail branché, le code ne sort jamais par l'API.
    assert corps["code"] is None and corps["mode_demo"] is False
    assert (
        corps["envoye_a"] == archiveur.email[0] + "•••@" + archiveur.email.split("@")[1]
    )

    [(destinataire, sujet, texte)] = boite
    assert destinataire == archiveur.email
    assert "signature" in sujet
    code = re.search(r"\b(\d{6})\b", texte).group(1)
    assert archive.titre in texte and "10 minutes" in texte
    for sequence in _sequences(db, archive):
        lignes = client.get(f"/sequences/{sequence.id}/sous-titres").json()
        if lignes:
            client.patch(
                f"/sequences/{sequence.id}/sous-titres",
                json={"lignes": [{"id": lignes[0]["id"], "texte": "Relu"}]},
            )
    assert _signer(client, archive, code).status_code == 201


def test_echec_d_envoi_aucun_code_valable(db, connecte, magasin, monkeypatch):
    from app.services import courriel

    for nom, valeur in {
        "smtp_hote": "smtp.exemple.org",
        "smtp_utilisateur": "eterna@exemple.org",
        "smtp_mot_de_passe": "secret-de-test",
    }.items():
        monkeypatch.setattr(courriel.settings, nom, valeur)

    def en_panne(*_args):
        raise courriel.EnvoiCourrielImpossible("L'e-mail n'a pas pu partir (OSError).")

    monkeypatch.setattr(courriel, "envoyer", en_panne)
    archiveur = _utilisateur(db)
    archive = archive_a_verifier(db, archiveur)
    reponse = connecte(archiveur).post(f"/archives/{archive.id}/signature/code")
    assert reponse.status_code == 503
    assert "n'a pas pu partir" in reponse.json()["detail"]
    assert magasin.lire(signature._cle(archive.id, archiveur.id)) is None


def test_masquer_l_adresse():
    from app.services.courriel import masquer

    assert masquer("nadia.benali@exemple.org") == "n•••@exemple.org"
    assert masquer("pas-une-adresse") == "•••"


def test_texte_du_code_sans_lien_ni_archive():
    from app.services.courriel import texte_code

    texte = texte_code("123456", "signer « Médina »", 10)
    assert "123456" in texte and "10 minutes" in texte
    assert "http" not in texte  # aucun lien : on ne clique pas sur un code


def test_education_refusee_au_depot(db, connecte):
    archiveur = _utilisateur(db)
    archive = archive_a_verifier(db, archiveur)
    archive.education_gratuite = False
    db.flush()
    client = connecte(archiveur)
    _tout_valider(client, archive)

    reponse = _signer(client, archive, _code(client, archive))

    assert reponse.status_code == 201, reponse.text
    attestation = db.scalars(
        select(Attestation).where(Attestation.archive_id == archive.id)
    ).one()
    assert attestation.recapitulatif["usages"] == ["documentaire", "reseaux"]


def test_ni_prix_ni_education_signature_refusee(db, connecte):
    archiveur = _utilisateur(db)
    archive = archive_a_verifier(db, archiveur)
    archive.education_gratuite = False
    for sequence in _sequences(db, archive):
        sequence.prix_documentaire_millimes = None
    db.flush()
    client = connecte(archiveur)
    _tout_valider(client, archive)

    reponse = _signer(client, archive, _code(client, archive))

    assert reponse.status_code in (409, 422), reponse.text
    assert "fixez un prix" in reponse.text
    db.refresh(archive)
    assert archive.statut == "a_verifier"
