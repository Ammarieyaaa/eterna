"""A4 · Code de sécurité de l'équipe Eterna : sans code valide, aucune route /admin."""

import re
import uuid

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select

from app.api import admin as api_admin
from app.api.archives import magasin_codes
from app.core.db import get_db
from app.core.limiter import limiter
from app.core.security import hacher_mot_de_passe
from app.main import app
from app.models import Journal, Utilisateur
from app.services import code_equipe
from app.services.signature import MagasinMemoire

MOT_DE_PASSE = "un-mot-de-passe-de-test"


def _compte(db, role: str, telephone: str | None = "+216 98 765 117") -> Utilisateur:
    u = Utilisateur(
        email=f"{role}-{uuid.uuid4().hex[:8]}@exemple.org",
        nom=f"{role} test",
        role=role,
        telephone=telephone,
        mot_de_passe_hash=hacher_mot_de_passe(MOT_DE_PASSE),
    )
    db.add(u)
    db.flush()
    return u


@pytest.fixture
def connexion(db, monkeypatch):
    """`connexion(utilisateur)` : vrai parcours mot de passe → cookie de session."""
    monkeypatch.setattr(code_equipe.settings, "mode_demo", True)
    magasin = MagasinMemoire()
    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[magasin_codes] = lambda: magasin
    limiter.reset()

    def _client(utilisateur: Utilisateur) -> TestClient:
        client = TestClient(app)
        r = client.post(
            "/comptes/connexion",
            json={"email": utilisateur.email, "mot_de_passe": MOT_DE_PASSE},
        )
        assert r.status_code == 200, r.text
        return client

    try:
        yield _client
    finally:
        app.dependency_overrides.clear()
        limiter.reset()


def _routes_admin():
    return [
        (methode, re.sub(r"\{[^}]+\}", str(uuid.uuid4()), r.path))
        for r in api_admin.router.routes
        for methode in sorted(getattr(r, "methods", set()) - {"HEAD", "OPTIONS"})
    ]


def _actions(db, utilisateur: Utilisateur) -> list[str]:
    return list(
        db.scalars(
            select(Journal.action)
            .where(Journal.acteur == str(utilisateur.id))
            .order_by(Journal.id)
        )
    )


def _faux(code: str) -> str:
    return f"{(int(code) + 1) % 10**6:06d}"


def test_sans_code_aucune_route_admin(db, connexion):
    admin = _compte(db, "admin")
    client = connexion(admin)

    moi = client.get("/comptes/moi").json()
    assert moi["role"] == "admin" and moi["code_requis"] is True

    routes = _routes_admin()
    assert len(routes) >= 8
    for methode, url in routes:
        r = client.request(methode, url, json={})
        assert r.status_code == 403, (methode, url)
        assert r.json()["detail"] == "Code de sécurité requis"
    # Le privilège admin ailleurs (archives des autres, profil) est fermé aussi.
    assert client.patch("/comptes/moi", json={"nom": "X"}).status_code == 403


def test_bon_code_ouvre_l_admin_et_va_au_journal(db, connexion):
    admin = _compte(db, "admin")
    client = connexion(admin)

    envoi = client.post("/comptes/code").json()
    assert envoi["mode_demo"] is True and envoi["telephone_fin"] == "117"
    assert re.fullmatch(r"[0-9]{6}", envoi["code"])

    faux = client.post(
        "/comptes/code/verification", json={"code": _faux(envoi["code"])}
    )
    assert faux.status_code == 400
    assert faux.json()["detail"] == "Code incorrect. Il reste 4 essais."

    bon = client.post("/comptes/code/verification", json={"code": envoi["code"]})
    assert bon.status_code == 200 and bon.json()["destination"] == "/admin"
    assert client.get("/admin/resume").status_code == 200
    assert client.get("/comptes/moi").json()["code_requis"] is False
    assert _actions(db, admin)[-2:] == [
        "connexion.equipe",
        "connexion.equipe.code_valide",
    ]

    # Usage unique : le même code ne resert pas.
    again = client.post("/comptes/code/verification", json={"code": envoi["code"]})
    assert again.status_code == 400


def test_le_code_vaut_pour_une_seule_session(db, connexion):
    admin = _compte(db, "admin")
    premier = connexion(admin)
    code = premier.post("/comptes/code").json()["code"]
    assert (
        premier.post("/comptes/code/verification", json={"code": code}).status_code
        == 200
    )

    second = connexion(admin)  # autre appareil : il lui faut son propre code
    assert second.get("/admin/resume").status_code == 403
    assert premier.get("/admin/resume").status_code == 200


def test_cinq_essais_au_plus(db, connexion):
    admin = _compte(db, "admin")
    client = connexion(admin)
    code = client.post("/comptes/code").json()["code"]

    for restants in (4, 3, 2, 1):
        r = client.post("/comptes/code/verification", json={"code": _faux(code)})
        assert r.json()["detail"].endswith(
            f"{restants} essai{'s' if restants > 1 else ''}."
        )
    cinquieme = client.post("/comptes/code/verification", json={"code": _faux(code)})
    assert cinquieme.status_code == 429
    # Même le bon code est refusé : il faut en demander un nouveau.
    bloque = client.post("/comptes/code/verification", json={"code": code})
    assert bloque.status_code == 429
    assert client.get("/admin/resume").status_code == 403
    assert "connexion.equipe.code_bloque" in _actions(db, admin)

    nouveau = client.post("/comptes/code").json()["code"]
    assert (
        client.post("/comptes/code/verification", json={"code": nouveau}).status_code
        == 200
    )


def test_code_mal_forme_refuse(db, connexion):
    client = connexion(_compte(db, "admin"))
    client.post("/comptes/code")
    for code in ("12345", "1234567", "12a456", " 123456"):
        r = client.post("/comptes/code/verification", json={"code": code})
        assert r.status_code == 422, code


def test_reserve_a_l_equipe(db, connexion):
    for role in ("createur", "archiveur"):
        client = connexion(_compte(db, role))
        assert client.get("/comptes/moi").json()["code_requis"] is False
        assert client.post("/comptes/code").status_code == 403
        r = client.post("/comptes/code/verification", json={"code": "123456"})
        assert r.status_code == 403


def test_sans_session_401(db, connexion):
    client = TestClient(app)
    assert client.post("/comptes/code").status_code == 401
    assert client.get("/admin/resume").status_code == 401


def test_sans_mode_demo_ni_courriel_pas_de_code(db, connexion, monkeypatch):
    client = connexion(_compte(db, "admin"))
    monkeypatch.setattr(code_equipe.settings, "mode_demo", False)
    r = client.post("/comptes/code")
    assert r.status_code == 503
    assert "SMTP" in r.json()["detail"]


def test_code_equipe_par_courriel(db, connexion, monkeypatch):
    import re

    from app.services import courriel

    envoyes = []
    for nom, valeur in {
        "smtp_hote": "smtp.exemple.org",
        "smtp_utilisateur": "eterna@exemple.org",
        "smtp_mot_de_passe": "secret-de-test",
    }.items():
        monkeypatch.setattr(courriel.settings, nom, valeur)
    monkeypatch.setattr(courriel, "envoyer", lambda *args: envoyes.append(args))
    admin = _compte(db, "admin")
    client = connexion(admin)
    envoi = client.post("/comptes/code").json()
    assert envoi["code"] is None and envoi["mode_demo"] is False
    assert envoi["envoye_a"].endswith("@" + admin.email.split("@")[1])
    [(destinataire, _sujet, texte)] = envoyes
    assert destinataire == admin.email
    code = re.search(r"\b(\d{6})\b", texte).group(1)
    r = client.post("/comptes/code/verification", json={"code": code})
    assert r.status_code == 200, r.text


def test_connexion_annonce_le_code(db, connexion):
    admin = _compte(db, "admin", telephone=None)
    r = TestClient(app).post(
        "/comptes/connexion", json={"email": admin.email, "mot_de_passe": MOT_DE_PASSE}
    )
    assert r.json()["code_requis"] is True
    # Sans téléphone connu, le code part quand même (démo) ; l'écran n'annonce pas de fin.
    client = connexion(admin)
    assert client.post("/comptes/code").json()["telephone_fin"] is None
