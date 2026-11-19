"""Tests pour le ticket S-02 : comptes, sessions, rôles et sécurité."""

import uuid

import pytest
from fastapi import Depends, FastAPI, Response
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.limiter import limiter
from app.core.security import (
    NOM_COOKIE_SESSION,
    exiger_role,
    hacher_mot_de_passe,
    poser_cookie_session,
    proprietaire_de,
    utilisateur_courant,
    verifier_mot_de_passe,
)
from app.main import app
from app.models.archives import Archive
from app.models.comptes import Utilisateur
from app.schemas.comptes import Inscription
from app.seed import seed

# ---------------------------------------------------------------------------
# Tests unitaires indépendants de la base de données
# ---------------------------------------------------------------------------


def test_inscription_sans_conditions_refusee() -> None:
    """Critère : Inscription sans conditions acceptées → 422."""
    client = TestClient(app)
    payload = {
        "email": "test@exemple.org",
        "mot_de_passe": "Secret1234!",
        "nom": "Test User",
        "role": "createur",
        "conditions_acceptees": False,
    }
    reponse = client.post("/comptes/inscription", json=payload)
    assert reponse.status_code == 422


def test_inscription_admin_refusee() -> None:
    """Critère : Pas d'inscription publique pour le rôle admin → 422."""
    client = TestClient(app)
    payload = {
        "email": "admin@exemple.org",
        "mot_de_passe": "Secret1234!",
        "nom": "Admin Test",
        "role": "admin",
        "conditions_acceptees": True,
    }
    reponse = client.post("/comptes/inscription", json=payload)
    assert reponse.status_code == 422


def test_inscription_archiveur_champs_obligatoires() -> None:
    """Pour l'archiveur, organisation, téléphone et garantie des droits sont requis."""
    client = TestClient(app)
    # Sans organisation ni téléphone ni garantie des droits
    payload = {
        "email": "archiveur@exemple.org",
        "mot_de_passe": "Secret1234!",
        "nom": "Fonds d'archive",
        "role": "archiveur",
        "conditions_acceptees": True,
    }
    reponse = client.post("/comptes/inscription", json=payload)
    assert reponse.status_code == 422

    # Avec organisation et téléphone mais sans garantie des droits
    payload["organisation"] = "Archives du Nord"
    payload["telephone"] = "+216 71 123 456"
    payload["garantit_droits"] = False
    reponse = client.post("/comptes/inscription", json=payload)
    assert reponse.status_code == 422

    # Valide avec garantie des droits
    payload["garantit_droits"] = True
    validated = Inscription.model_validate(payload)
    assert validated.role == "archiveur"
    assert validated.garantit_droits is True


def test_hachage_argon2_et_aucun_mot_de_passe_en_clair() -> None:
    """Critère : Hachage Argon2 et aucun mot de passe en clair."""
    mot_de_passe = "MonMotDePasseTr3sSecurise!"
    hash_genere = hacher_mot_de_passe(mot_de_passe)

    assert hash_genere != mot_de_passe
    assert hash_genere.startswith("$argon2")
    assert verifier_mot_de_passe(hash_genere, mot_de_passe) is True
    assert verifier_mot_de_passe(hash_genere, "MauvaisMotDePasse") is False


def test_attributs_cookie_session() -> None:
    """Critère : Le cookie est HttpOnly, SameSite=Lax, et Secure en production."""
    jeton = "test_token_aleatoire_12345"
    response = Response()

    # Session normale (sans rester connecté)
    settings.cookie_secure = False
    poser_cookie_session(response, jeton, rester_connecte=False)

    en_tete_cookie = response.headers.get("set-cookie", "")
    assert NOM_COOKIE_SESSION in en_tete_cookie
    assert "HttpOnly" in en_tete_cookie
    assert "SameSite=lax" in en_tete_cookie
    assert "Max-Age" not in en_tete_cookie

    # Session avec rester connecté (7 jours) et Secure=True
    response_longue = Response()
    settings.cookie_secure = True
    try:
        poser_cookie_session(response_longue, jeton, rester_connecte=True)
        en_tete_longue = response_longue.headers.get("set-cookie", "")
        assert "Max-Age=604800" in en_tete_longue
        assert "Secure" in en_tete_longue
    finally:
        settings.cookie_secure = False


def test_createur_recoit_403_sur_route_archiveur() -> None:
    """Critère : Un créateur reçoit 403 sur une route archiveur."""
    test_app = FastAPI()

    utilisateur_factice = Utilisateur(
        id=uuid.uuid4(),
        email="createur@exemple.org",
        nom="Nadia",
        role="createur",
        mot_de_passe_hash="argon2-factice",
    )

    test_app.dependency_overrides[utilisateur_courant] = lambda: utilisateur_factice

    @test_app.get("/archiveur/espace")
    def route_archiveur(_user: Utilisateur = Depends(exiger_role("archiveur"))):
        return {"ok": True}

    client = TestClient(test_app)
    reponse = client.get("/archiveur/espace")
    assert reponse.status_code == 403
    assert "Accès interdit" in reponse.json().get("detail", "")


def test_archiveur_recoit_404_sur_archive_d_un_autre() -> None:
    """Critère : Un archiveur reçoit 404 sur l'archive d'un autre."""
    archiveur_connecte = Utilisateur(
        id=uuid.uuid4(),
        email="amel@exemple.org",
        nom="Amel",
        role="archiveur",
        mot_de_passe_hash="argon2-factice",
    )
    autre_archiveur = Utilisateur(
        id=uuid.uuid4(),
        email="autre@exemple.org",
        nom="Autre",
        role="archiveur",
        mot_de_passe_hash="argon2-factice",
    )

    archive_autre = Archive(
        id=uuid.uuid4(),
        proprietaire_id=autre_archiveur.id,
        titre="Vidéo privée",
        cle_original="originaux/prive.mp4",
        empreinte_sha256="0" * 64,
    )

    # L'archiveur connecté ne doit pas voir l'archive d'un autre -> 404
    with pytest.raises(Exception) as exc:
        proprietaire_de(archive_autre, archiveur_connecte)
    assert exc.value.status_code == 404

    # Le vrai propriétaire y a accès
    assert proprietaire_de(archive_autre, autre_archiveur) is True

    # Un administrateur y a également accès
    admin_user = Utilisateur(
        id=uuid.uuid4(),
        email="admin@exemple.org",
        nom="Admin",
        role="admin",
        mot_de_passe_hash="argon2-factice",
    )
    assert proprietaire_de(archive_autre, admin_user) is True


def test_limitation_debit_connexion() -> None:
    """Critère : La 6ᵉ tentative de connexion en une minute → 429."""
    limiter.reset()
    client = TestClient(app)

    # Simule get_db pour éviter toute tentative de connexion réseau
    # lors du test de limitation de débit
    class MockSession:
        def scalar(self, *args, **kwargs):
            return None

        def close(self):
            pass

    from app.core.db import get_db

    app.dependency_overrides[get_db] = lambda: MockSession()
    try:
        payload = {
            "email": "inconnu@exemple.org",
            "mot_de_passe": "MauvaisMotDePasse1!",
        }
        statuses = [
            client.post("/comptes/connexion", json=payload).status_code
            for _ in range(6)
        ]
        assert statuses[:5] == [401, 401, 401, 401, 401]
        assert statuses[5] == 429
    finally:
        app.dependency_overrides.pop(get_db, None)
        limiter.reset()


def test_seed_sans_mot_de_passe_echoue(monkeypatch: pytest.MonkeyPatch) -> None:
    """python -m app.seed refuse de s'exécuter sans DEMO_MOT_DE_PASSE."""
    monkeypatch.delenv("DEMO_MOT_DE_PASSE", raising=False)
    with pytest.raises(SystemExit):
        seed()


# ---------------------------------------------------------------------------
# Tests d'intégration avec base de données (si PostgreSQL configuré)
# ---------------------------------------------------------------------------


@pytest.fixture
def client_db(db: Session):
    """Client dont l'API lit et écrit dans la session de test.

    Sans cela, l'API ouvrirait sa propre connexion : elle ne verrait pas les données
    du test et écrirait pour de vrai dans la base (journal immuable compris).
    """
    from app.core.db import get_db

    app.dependency_overrides[get_db] = lambda: db
    limiter.reset()
    try:
        yield TestClient(app)
    finally:
        app.dependency_overrides.pop(get_db, None)
        limiter.reset()


def test_inscription_et_journal(db: Session, client_db: TestClient) -> None:
    """Création d'un compte : persistance, cookie, et écriture dans le journal."""
    client = client_db

    email = f"createur-{uuid.uuid4().hex[:8]}@exemple.org"
    payload = {
        "email": email,
        "mot_de_passe": "SuperP@ssw0rd2026!",
        "nom": "Nouveau Créateur",
        "role": "createur",
        "conditions_acceptees": True,
    }
    reponse = client.post("/comptes/inscription", json=payload)
    assert reponse.status_code == 201
    corps = reponse.json()
    assert corps["email"] == email
    assert corps["role"] == "createur"
    assert "mot_de_passe" not in corps
    assert "mot_de_passe_hash" not in corps

    # Vérification en base
    utilisateur = db.query(Utilisateur).filter_by(email=email).first()
    assert utilisateur is not None
    assert utilisateur.mot_de_passe_hash.startswith("$argon2")
    assert "SuperP@ssw0rd2026!" not in utilisateur.mot_de_passe_hash


def test_connexion_admin_journalisee(db: Session, client_db: TestClient) -> None:
    """Connexion d'un administrateur (équipe Eterna) inscrite au journal."""
    mdp = "AdminPass1234!"
    admin = Utilisateur(
        email=f"admin-{uuid.uuid4().hex[:8]}@exemple.org",
        nom="Ines Test",
        role="admin",
        mot_de_passe_hash=hacher_mot_de_passe(mdp),
    )
    db.add(admin)
    db.commit()

    reponse = client_db.post(
        "/comptes/connexion",
        json={"email": admin.email, "mot_de_passe": mdp, "rester_connecte": True},
    )
    assert reponse.status_code == 200
    assert NOM_COOKIE_SESSION in reponse.headers.get("set-cookie", "")

    from app.models.journal import Journal

    ligne = (
        db.query(Journal)
        .filter_by(objet_id=str(admin.id), action="connexion.equipe")
        .one_or_none()
    )
    assert ligne is not None
    assert ligne.acteur == str(admin.id)


def test_seed_comptes_demo_avec_variable(
    db: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    """python -m app.seed crée les 3 comptes de démo sans mot de passe dans le code."""
    mdp_test = "DemoTestPass2026!"
    mdp_equipe = "EquipeTestPass2026!"
    monkeypatch.setenv("DEMO_MOT_DE_PASSE", mdp_test)
    monkeypatch.setenv("DEMO_MOT_DE_PASSE_EQUIPE", mdp_equipe)

    # Remplace SessionLocal par la session de test
    class MockSessionContext:
        def __enter__(self):
            return db

        def __exit__(self, exc_type, exc_val, exc_tb):
            pass

    import app.seed as seed_module

    monkeypatch.setattr(seed_module, "SessionLocal", MockSessionContext)

    comptes = seed()
    assert len(comptes) == 3
    noms = {c.nom for c in comptes}
    assert "Nadia Benali" in noms
    assert "Amel Haddad" in noms
    assert "Ines" in noms

    # Le mot de passe de démo n'ouvre jamais l'espace de l'équipe (audit SEC-01).
    for c in comptes:
        attendu = mdp_equipe if c.role == "admin" else mdp_test
        assert verifier_mot_de_passe(c.mot_de_passe_hash, attendu) is True
        if c.role == "admin":
            assert verifier_mot_de_passe(c.mot_de_passe_hash, mdp_test) is False


def test_mot_de_passe_trop_long_refuse() -> None:
    """Argon2 sur un texte énorme ralentirait le serveur : 128 caractères au plus."""
    client = TestClient(app)
    reponse = client.post(
        "/comptes/connexion",
        json={"email": "x@exemple.org", "mot_de_passe": "a" * 129},
    )
    assert reponse.status_code == 422


def test_limitation_debit_inscription(client_db: TestClient) -> None:
    """La 11ᵉ inscription en une heure depuis la même adresse → 429."""
    statuts = [
        client_db.post(
            "/comptes/inscription",
            json={
                "email": f"createur-{uuid.uuid4().hex[:8]}@exemple.org",
                "mot_de_passe": "SuperP@ssw0rd2026!",
                "nom": "Créateur",
                "role": "createur",
                "conditions_acceptees": True,
            },
        ).status_code
        for _ in range(11)
    ]
    assert statuts[:10] == [201] * 10
    assert statuts[10] == 429


def test_un_nouvel_archiveur_est_a_verifier(client_db: TestClient) -> None:
    """D3 : un archiveur inscrit attend la vérification de l'équipe avant de publier."""
    reponse = client_db.post(
        "/comptes/inscription",
        json={
            "email": f"fonds-{uuid.uuid4().hex[:8]}@exemple.org",
            "mot_de_passe": "MotDePasse2026!",
            "nom": "Leïla",
            "role": "archiveur",
            "organisation": "Fonds Corniche",
            "telephone": "+216 20 000 000",
            "conditions_acceptees": True,
            "garantit_droits": True,
        },
    )
    assert reponse.status_code == 201, reponse.text
    assert reponse.json()["statut_verification"] == "a_verifier"
