"""Connexion avec Google (OpenID Connect, flux « code d'autorisation »).

1. `url_autorisation` : on envoie la personne chez Google avec un `state` (contre la
   falsification de requête) et un `nonce` (contre le rejeu), à usage unique.
2. Au retour, `identite` échange le code **directement** auprès de Google (HTTPS, avec le
   secret du client). Le jeton d'identité reçu par ce canal est authentifié par TLS
   (OpenID Connect Core, § 3.1.3.7) ; on vérifie quand même l'émetteur, le client
   (`aud`), l'expiration, le `nonce` et que l'e-mail est vérifié par Google.

Règle 5 : seule l'identité de la personne transite ; aucune archive n'est envoyée à Google.
Champs demandés : `openid email profile` seulement.
"""

from __future__ import annotations

import base64
import json
import time
import urllib.error
import urllib.parse
import urllib.request
from dataclasses import dataclass

from app.core.config import settings

URL_AUTORISATION = "https://accounts.google.com/o/oauth2/v2/auth"
URL_JETON = "https://oauth2.googleapis.com/token"
EMETTEURS = ("https://accounts.google.com", "accounts.google.com")
DELAI_S = 15
TOLERANCE_HORLOGE_S = 60


class GoogleRefuse(Exception):
    """Réponse de Google absente, invalide ou refusée : on ne connecte personne."""


@dataclass
class Identite:
    email: str
    nom: str
    sub: str


def configure() -> bool:
    return bool(settings.google_client_id and settings.google_client_secret)


def adresse_retour() -> str:
    return f"{settings.url_interface.rstrip('/')}/api/comptes/google/retour"


def url_autorisation(state: str, nonce: str) -> str:
    parametres = {
        "client_id": settings.google_client_id,
        "redirect_uri": adresse_retour(),
        "response_type": "code",
        "scope": "openid email profile",
        "state": state,
        "nonce": nonce,
        "prompt": "select_account",
    }
    return f"{URL_AUTORISATION}?{urllib.parse.urlencode(parametres)}"


def _echanger(code: str) -> dict:
    """Échange le code contre les jetons (remplacé dans les tests)."""
    donnees = urllib.parse.urlencode(
        {
            "code": code,
            "client_id": settings.google_client_id,
            "client_secret": settings.google_client_secret,
            "redirect_uri": adresse_retour(),
            "grant_type": "authorization_code",
        }
    ).encode()
    requete = urllib.request.Request(
        URL_JETON,
        data=donnees,
        method="POST",
        headers={"Content-Type": "application/x-www-form-urlencoded"},
    )
    try:
        with urllib.request.urlopen(requete, timeout=DELAI_S) as reponse:  # noqa: S310
            return json.loads(reponse.read().decode())
    except urllib.error.HTTPError as erreur:
        raise GoogleRefuse(f"Google a refusé le code ({erreur.code}).") from None
    except (OSError, ValueError) as erreur:
        raise GoogleRefuse(
            f"Google est injoignable ({type(erreur).__name__})."
        ) from None


def _charge_utile(jeton: str) -> dict:
    try:
        partie = jeton.split(".")[1]
        partie += "=" * (-len(partie) % 4)
        return json.loads(base64.urlsafe_b64decode(partie))
    except (IndexError, ValueError) as erreur:
        raise GoogleRefuse("Jeton d'identité illisible.") from erreur


def identite(code: str, nonce: str, maintenant: float | None = None) -> Identite:
    """Identité vérifiée de la personne, ou GoogleRefuse."""
    jetons = _echanger(code)
    jeton = jetons.get("id_token")
    if not jeton:
        raise GoogleRefuse("Google n'a pas renvoyé de jeton d'identité.")
    c = _charge_utile(jeton)
    maintenant = maintenant or time.time()
    if c.get("iss") not in EMETTEURS:
        raise GoogleRefuse("Émetteur inattendu.")
    if c.get("aud") != settings.google_client_id:
        raise GoogleRefuse("Jeton destiné à une autre application.")
    if float(c.get("exp", 0)) + TOLERANCE_HORLOGE_S < maintenant:
        raise GoogleRefuse("Jeton expiré.")
    if not nonce or c.get("nonce") != nonce:
        raise GoogleRefuse("Jeton rejoué ou falsifié.")
    if c.get("email_verified") is not True or not c.get("email"):
        raise GoogleRefuse("Adresse e-mail non vérifiée par Google.")
    return Identite(
        email=str(c["email"]).lower().strip(),
        nom=str(c.get("name") or c["email"].split("@")[0])[:200],
        sub=str(c.get("sub", "")),
    )


def suite_interne(suite: str | None) -> str:
    """Page où revenir : seulement un chemin du site (pas de redirection ouverte)."""
    if not suite or not suite.startswith("/") or suite.startswith(("//", "/\\")):
        return "/"
    return suite
