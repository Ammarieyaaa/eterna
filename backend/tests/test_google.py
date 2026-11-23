"""Connexion avec Google (PX-01) : state et nonce, vérification du jeton, inscription.

Google est remplacé par un faux (`google._echanger`) : aucun appel réseau.
"""

from __future__ import annotations

import base64
import json
import time
import uuid
from urllib.parse import parse_qs, urlparse

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select

from app.api.archives import magasin_codes
from app.core.db import get_db
from app.core.limiter import limiter
from app.core.security import (
    NOM_COOKIE_SESSION,
    creer_session,
    hacher_mot_de_passe,
    verifier_mot_de_passe,
)
from app.main import app
from app.models import Journal, Utilisateur
from app.models import Session as SessionModel
from app.seed import adresse_demo, adresses_par_role
from app.services import google, journal
from app.services.signature import MagasinMemoire

CLIENT = "client-de-test.apps.googleusercontent.com"


def _jeton(**champs) -> str:
    def b64(d):
        return base64.urlsafe_b64encode(json.dumps(d).encode()).decode().rstrip("=")

    return f"{b64({'alg': 'RS256'})}.{b64(champs)}.signature"


@pytest.fixture
def env(db, monkeypatch):
    magasin = MagasinMemoire()
    monkeypatch.setattr(google.settings, "google_client_id", CLIENT)
    monkeypatch.setattr(google.settings, "google_client_secret", "secret-de-test")
    monkeypatch.setattr(google.settings, "url_interface", "http://localhost:3000")
    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[magasin_codes] = lambda: magasin
    limiter.reset()
    reponses = {}

    def faux_echange(code):
        reponses["code"] = code
        return {"id_token": reponses["jeton"]}

    monkeypatch.setattr(google, "_echanger", faux_echange)
    client = TestClient(app, follow_redirects=False)
    yield client, magasin, reponses
    app.dependency_overrides.clear()
    limiter.reset()


def _debut(client, suite="/mon-espace"):
    r = client.get("/comptes/google", params={"suite": suite})
    assert r.status_code == 302
    url = urlparse(r.headers["location"])
    assert url.netloc == "accounts.google.com"
    q = parse_qs(url.query)
    assert q["scope"] == ["openid email profile"]
    assert q["redirect_uri"] == ["http://localhost:3000/api/comptes/google/retour"]
    return q["state"][0], q["nonce"][0]


def _identite(nonce, **autres):
    return _jeton(
        iss="https://accounts.google.com",
        aud=CLIENT,
        exp=time.time() + 600,
        nonce=nonce,
        email=autres.pop("email", "nouvelle.personne@gmail.com"),
        email_verified=autres.pop("email_verified", True),
        name="Nouvelle Personne",
        sub="1234",
        **autres,
    )


def _compte(db, role="createur", email=None):
    u = Utilisateur(
        email=email or f"{uuid.uuid4().hex[:8]}@gmail.com",
        mot_de_passe_hash=hacher_mot_de_passe("mot-de-passe-test"),
        nom="Compte existant",
        role=role,
        organisation="Fonds" if role != "createur" else None,
        telephone="+216 98 765 117" if role != "createur" else None,
    )
    db.add(u)
    db.flush()
    return u


def test_sans_identifiants_message_clair(db, monkeypatch, env):
    client, _, _ = env
    monkeypatch.setattr(google.settings, "google_client_id", "")
    r = client.get("/comptes/google")
    assert r.status_code == 302
    assert r.headers["location"] == "/connexion?erreur=google_indisponible"


def test_compte_existant_connecte_et_journalise(db, env):
    client, _, reponses = env
    u = _compte(db)
    state, nonce = _debut(client)
    reponses["jeton"] = _identite(nonce, email=u.email)
    r = client.get("/comptes/google/retour", params={"code": "c0de", "state": state})
    assert r.status_code == 302
    assert r.headers["location"] == "/mon-espace"
    assert NOM_COOKIE_SESSION in r.cookies
    assert reponses["code"] == "c0de"
    assert db.scalar(
        select(Journal).where(
            Journal.action == "connexion.google", Journal.objet_id == str(u.id)
        )
    )


def test_nouvelle_personne_complete_son_inscription(db, env):
    client, _, reponses = env
    state, nonce = _debut(client)
    reponses["jeton"] = _identite(nonce)
    r = client.get("/comptes/google/retour", params={"code": "c", "state": state})
    assert r.status_code == 302
    assert r.headers["location"].startswith("/inscription/google?jeton=")
    jeton = r.headers["location"].split("jeton=")[1]
    assert NOM_COOKIE_SESSION not in r.cookies  # pas de compte avant les conditions

    lu = client.get(f"/comptes/google/inscription/{jeton}").json()
    assert lu == {"email": "nouvelle.personne@gmail.com", "nom": "Nouvelle Personne"}

    # Les conditions sont obligatoires, et un archiveur donne ses informations.
    sans_conditions = client.post(
        "/comptes/google/inscription",
        json={
            "jeton": jeton,
            "nom": "N",
            "role": "createur",
            "conditions_acceptees": False,
        },
    )
    assert sans_conditions.status_code == 422
    archiveur_incomplet = client.post(
        "/comptes/google/inscription",
        json={
            "jeton": jeton,
            "nom": "N",
            "role": "archiveur",
            "conditions_acceptees": True,
        },
    )
    assert archiveur_incomplet.status_code == 422

    r = client.post(
        "/comptes/google/inscription",
        json={
            "jeton": jeton,
            "nom": "Nouvelle Personne",
            "role": "createur",
            "conditions_acceptees": True,
        },
    )
    assert r.status_code == 201, r.text
    assert NOM_COOKIE_SESSION in r.cookies
    u = db.scalar(
        select(Utilisateur).where(Utilisateur.email == "nouvelle.personne@gmail.com")
    )
    assert u.role == "createur"
    # Le lien ne sert qu'une fois.
    assert client.get(f"/comptes/google/inscription/{jeton}").status_code == 404


def test_role_admin_impossible_par_google(db, env):
    client, _, reponses = env
    state, nonce = _debut(client)
    reponses["jeton"] = _identite(nonce)
    jeton = (
        client.get("/comptes/google/retour", params={"code": "c", "state": state})
        .headers["location"]
        .split("jeton=")[1]
    )
    r = client.post(
        "/comptes/google/inscription",
        json={
            "jeton": jeton,
            "nom": "N",
            "role": "admin",
            "conditions_acceptees": True,
        },
    )
    assert r.status_code == 422


def test_compte_de_l_equipe_refuse(db, env):
    client, _, reponses = env
    u = _compte(db, role="admin")
    state, nonce = _debut(client)
    reponses["jeton"] = _identite(nonce, email=u.email)
    r = client.get("/comptes/google/retour", params={"code": "c", "state": state})
    assert r.headers["location"] == "/connexion?erreur=google_equipe"
    assert NOM_COOKIE_SESSION not in r.cookies


@pytest.mark.parametrize(
    "falsification",
    [
        {"aud": "autre-application"},
        {"iss": "https://faux.example"},
        {"exp": 1},
        {"email_verified": False},
        {"nonce": "rejoue"},
    ],
)
def test_jeton_invalide_aucune_connexion(db, env, falsification):
    client, _, reponses = env
    u = _compte(db)
    state, nonce = _debut(client)
    champs = {
        "iss": "https://accounts.google.com",
        "aud": CLIENT,
        "exp": time.time() + 600,
        "nonce": nonce,
        "email": u.email,
        "email_verified": True,
    } | falsification
    reponses["jeton"] = _jeton(**champs)
    r = client.get("/comptes/google/retour", params={"code": "c", "state": state})
    assert r.headers["location"] == "/connexion?erreur=google"
    assert NOM_COOKIE_SESSION not in r.cookies


def test_state_inconnu_ou_deja_utilise(db, env):
    client, _, reponses = env
    u = _compte(db)
    state, nonce = _debut(client)
    reponses["jeton"] = _identite(nonce, email=u.email)
    assert (
        client.get(
            "/comptes/google/retour", params={"code": "c", "state": state}
        ).headers["location"]
        == "/mon-espace"
    )
    # Rejeu du même retour : refusé.
    r = client.get("/comptes/google/retour", params={"code": "c", "state": state})
    assert r.headers["location"] == "/connexion?erreur=google"
    assert (
        client.get(
            "/comptes/google/retour", params={"code": "c", "state": "inconnu"}
        ).headers["location"]
        == "/connexion?erreur=google"
    )


def test_pas_de_redirection_vers_un_autre_site():
    assert google.suite_interne("//faux.example") == "/"
    assert google.suite_interne("/\\\\faux.example") == "/"
    assert google.suite_interne("https://faux.example") == "/"
    assert google.suite_interne("/archiveur") == "/archiveur"


def test_adresses_de_demo_reelles():
    assert adresse_demo("nadia.benali@exemple.org", None) == "nadia.benali@exemple.org"
    assert (
        adresse_demo("nadia.benali@exemple.org", "eterna.demo@gmail.com")
        == "eterna.demo+nadia.benali@gmail.com"
    )


def test_adresses_par_role_de_la_demo():
    assert adresses_par_role(None) == {}
    assert adresses_par_role(
        " createur = A@x.org , admin=c@z.org, inconnu=d@w.org, archiveur=pas-une-adresse"
    ) == {
        "createur": "a@x.org",
        "admin": "c@z.org",
    }


# --- PX-12 : attaques rejouées --------------------------------------------------------


def test_lien_de_retour_envoye_a_une_victime_refuse(db, env):
    attaquant, magasin, reponses = env
    u = _compte(db)
    state, nonce = _debut(attaquant)
    reponses["jeton"] = _identite(nonce, email=u.email)
    victime = TestClient(app, follow_redirects=False)  # autre navigateur, sans cookie
    r = victime.get("/comptes/google/retour", params={"code": "c", "state": state})
    assert r.headers["location"] == "/connexion?erreur=google"
    assert NOM_COOKIE_SESSION not in r.cookies
    assert magasin.lire(f"eterna:google:etat:{state}") is not None  # rien de consommé


def test_lien_d_inscription_google_lie_au_navigateur(db, env):
    client, _, reponses = env
    state, nonce = _debut(client)
    reponses["jeton"] = _identite(nonce)
    r = client.get("/comptes/google/retour", params={"code": "c", "state": state})
    jeton = r.headers["location"].split("jeton=")[1]
    autre = TestClient(app, follow_redirects=False)
    assert autre.get(f"/comptes/google/inscription/{jeton}").status_code == 404


def test_compte_cree_par_un_autre_avant_google_ne_lui_reste_pas(db, env):
    """Préemption de compte : l'attaquant s'inscrit avec l'adresse de la victime."""
    client, _, reponses = env
    u = _compte(db, "archiveur")
    u.rib = "0" * 20
    journal.ecrire(db, str(u.id), "compte.inscription", u, {"role": u.role})
    session, _ = creer_session(db, u.id)
    id_session = session.id

    state, nonce = _debut(client)
    reponses["jeton"] = _identite(nonce, email=u.email)
    r = client.get("/comptes/google/retour", params={"code": "c", "state": state})

    assert NOM_COOKIE_SESSION in r.cookies  # la vraie personne entre
    assert not verifier_mot_de_passe(u.mot_de_passe_hash, "mot-de-passe-test")
    assert u.rib is None
    requete = select(SessionModel.id).where(SessionModel.utilisateur_id == u.id)
    assert id_session not in db.scalars(requete).all()


@pytest.mark.parametrize(
    "cas", ["cree_par_l_equipe", "cree_par_google", "deja_rattache"]
)
def test_rattachement_ne_touche_pas_les_comptes_surs(db, env, cas):
    client, _, reponses = env
    u = _compte(db)
    if cas == "cree_par_google":
        journal.ecrire(db, str(u.id), "compte.inscription", u, {"via": "google"})
    if cas == "deja_rattache":
        journal.ecrire(db, str(u.id), "compte.inscription", u, {"role": u.role})
        journal.ecrire(db, str(u.id), "connexion.google", u)
    state, nonce = _debut(client)
    reponses["jeton"] = _identite(nonce, email=u.email)
    client.get("/comptes/google/retour", params={"code": "c", "state": state})
    assert verifier_mot_de_passe(u.mot_de_passe_hash, "mot-de-passe-test")
