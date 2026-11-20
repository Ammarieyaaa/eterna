"""Paiement Flouci (environnement développeur, puis production en changeant les clés).

D'après la documentation officielle (https://docs.flouci.com) :
- `POST {base}/api/v2/generate_payment`, en-tête `Authorization: Bearer <public>:<privée>`,
  montant en **millimes** (chaîne) ; réponse `result.payment_id` et `result.link` (page de
  paiement hébergée par Flouci : aucun numéro de carte ne passe par Eterna).
- `GET {base}/api/v2/verify_payment/{payment_id}` : un paiement n'est confirmé que si
  `success` est vrai **et** `result.status == "SUCCESS"`.
- Webhook (version 1) : `GET <webhook>?payment_id=…&success=True|False`, signé par
  `X-Flouci-Signature: t=<horodatage>,v1=<HMAC-SHA256 hex>` avec la clé privée sur
  `"<t>.payment_id=<id>&success=<success>"`. Toujours confirmer par `verify_payment`.
- Environnement de test : l'application « TEST APP » de chaque compte développeur, avec
  des cartes de test ; `verify_payment` garde le statut 20 minutes.

Les clés viennent de `.env` (FLOUCI_*), jamais du dépôt. Règle 5 : seuls le montant et la
référence de la licence partent chez Flouci, aucune archive.
"""

from __future__ import annotations

import hashlib
import hmac
import json
import time
import urllib.error
import urllib.request
from dataclasses import dataclass
from typing import Any

from app.core.config import settings

DELAI_S = 15
# Un webhook plus vieux que ça est refusé (rejeu).
TOLERANCE_WEBHOOK_S = 300
STATUTS_EN_COURS = ("PENDING",)
STATUTS_ECHEC = ("FAILURE", "EXPIRED", "SYSTEM_FAILURE")


class FlouciIndisponible(Exception):
    """Flouci n'a pas répondu, ou a répondu par une erreur."""


@dataclass
class PaiementCree:
    payment_id: str
    lien: str


@dataclass
class EtatPaiement:
    statut: str  # SUCCESS, PENDING, EXPIRED, FAILURE…
    montant_millimes: int | None
    reference: str | None  # developer_tracking_id : l'identifiant de la licence


def configure() -> bool:
    return bool(settings.flouci_cle_publique and settings.flouci_cle_privee)


def _requete(methode: str, chemin: str, corps: dict[str, Any] | None = None) -> dict:
    """Appel HTTPS à l'API Flouci (remplacé dans les tests)."""
    donnees = json.dumps(corps).encode() if corps is not None else None
    requete = urllib.request.Request(
        settings.flouci_url_api.rstrip("/") + chemin,
        data=donnees,
        method=methode,
        headers={
            "Authorization": (
                f"Bearer {settings.flouci_cle_publique}:{settings.flouci_cle_privee}"
            ),
            "Content-Type": "application/json",
            "Accept": "application/json",
        },
    )
    try:
        with urllib.request.urlopen(requete, timeout=DELAI_S) as reponse:  # noqa: S310
            return json.loads(reponse.read().decode())
    except urllib.error.HTTPError as erreur:
        # Jamais les clés dans le message.
        raise FlouciIndisponible(f"Flouci a répondu {erreur.code}.") from None
    except (OSError, ValueError) as erreur:
        raise FlouciIndisponible(
            f"Flouci est injoignable ({type(erreur).__name__})."
        ) from None


def creer_paiement(
    montant_millimes: int,
    reference: str,
    lien_succes: str,
    lien_echec: str,
    webhook: str | None = None,
) -> PaiementCree:
    corps: dict[str, Any] = {
        "amount": str(montant_millimes),
        "developer_tracking_id": reference,
        "accept_card": True,
        "success_link": lien_succes,
        "fail_link": lien_echec,
        "session_timeout_secs": 1200,
    }
    if webhook:
        corps |= {"webhook": webhook, "webhook_version": 1}
    reponse = _requete("POST", "/api/v2/generate_payment", corps)
    resultat = reponse.get("result") or {}
    if not resultat.get("success") or not resultat.get("payment_id"):
        raise FlouciIndisponible("Flouci n'a pas créé le paiement.")
    return PaiementCree(resultat["payment_id"], resultat["link"])


def verifier(payment_id: str) -> EtatPaiement:
    reponse = _requete("GET", f"/api/v2/verify_payment/{payment_id}")
    if not reponse.get("success"):
        raise FlouciIndisponible("Flouci ne connaît pas ce paiement.")
    resultat = reponse.get("result") or {}
    montant = resultat.get("amount")
    return EtatPaiement(
        statut=str(resultat.get("status", "")),
        montant_millimes=int(montant) if montant is not None else None,
        reference=resultat.get("developer_tracking_id"),
    )


def signature_webhook_valide(
    payment_id: str,
    success: str,
    entete: str | None,
    maintenant: float | None = None,
) -> bool:
    """Vérifie `X-Flouci-Signature` d'un webhook version 1 (temps constant, anti-rejeu)."""
    if not entete or not settings.flouci_cle_privee:
        return False
    try:
        parties = dict(morceau.split("=", 1) for morceau in entete.split(","))
        horodatage, recue = parties["t"], parties["v1"]
        age = abs((maintenant or time.time()) - int(horodatage))
    except (KeyError, ValueError):
        return False
    if age > TOLERANCE_WEBHOOK_S:
        return False
    signe = f"{horodatage}.payment_id={payment_id}&success={success}"
    attendue = hmac.new(
        settings.flouci_cle_privee.encode(), signe.encode(), hashlib.sha256
    ).hexdigest()
    return hmac.compare_digest(attendue, recue)
