"""Code de sécurité de l'équipe Eterna (A4) : second facteur après le mot de passe.

Les comptes admin voient les justificatifs et prennent les décisions : tant que le code
n'est pas validé, leur session ne donne accès à aucune route (voir `utilisateur_courant`).
Code à 6 chiffres, valable 10 minutes, 5 essais ; seule son empreinte est gardée (Redis).
Règle 12 : chaque code validé, et chaque blocage après 5 essais, est inscrit au journal.
"""

from __future__ import annotations

import hashlib
import secrets
import uuid
from dataclasses import dataclass

from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.base import maintenant_utc
from app.models.comptes import Session as SessionModel
from app.models.comptes import Utilisateur
from app.services import journal
from app.services.signature import MagasinCodes

DUREE_CODE_S = 10 * 60
ESSAIS_MAX = 5


class EnvoiImpossible(Exception):
    """Aucun SMS ne peut partir (503)."""


class CodeRefuse(Exception):
    """Code faux, expiré ou absent (400)."""


class TropDEssais(Exception):
    """5 essais faux : il faut demander un nouveau code (429)."""


@dataclass
class CodeEnvoye:
    expire_dans_s: int
    telephone_fin: str | None  # 3 derniers chiffres, comme « se terminant par 117 »
    mode_demo: bool
    code: str | None  # seulement en mode démo : aucun SMS n'est envoyé


def _cle(session_id: uuid.UUID) -> str:
    return f"eterna:equipe:{session_id}"


def _empreinte(session_id: uuid.UUID, code: str) -> str:
    return hashlib.sha256(
        f"{settings.secret_key}:equipe:{session_id}:{code}".encode()
    ).hexdigest()


def fin_telephone(telephone: str | None) -> str | None:
    chiffres = "".join(c for c in telephone or "" if c.isdigit())
    return chiffres[-3:] if len(chiffres) >= 3 else None


def envoyer_code(
    magasin: MagasinCodes, session: SessionModel, utilisateur: Utilisateur
) -> CodeEnvoye:
    """Nouveau code pour cette session ; il remplace le précédent et remet les essais à 0."""
    if not settings.mode_demo:
        raise EnvoiImpossible(
            "L'envoi de SMS n'est pas encore branché : activez MODE_DEMO pour la démo."
        )
    code = f"{secrets.randbelow(10**6):06d}"
    magasin.ecrire(
        _cle(session.id),
        {"empreinte": _empreinte(session.id, code), "essais": 0},
        DUREE_CODE_S,
    )
    return CodeEnvoye(DUREE_CODE_S, fin_telephone(utilisateur.telephone), True, code)


def verifier_code(
    db: Session,
    magasin: MagasinCodes,
    session: SessionModel,
    utilisateur: Utilisateur,
    code: str,
) -> None:
    """Valide la session si le code est bon ; sinon compte l'essai. Ne commite pas."""
    cle = _cle(session.id)
    etat = magasin.lire(cle)
    if etat is None:
        raise CodeRefuse("Code expiré ou absent : demandez un nouveau code.")
    if etat["essais"] >= ESSAIS_MAX:
        raise TropDEssais("Trop d'essais : demandez un nouveau code.")
    if not secrets.compare_digest(etat["empreinte"], _empreinte(session.id, code)):
        etat["essais"] += 1
        magasin.ecrire(cle, etat, DUREE_CODE_S)
        restants = ESSAIS_MAX - etat["essais"]
        if restants == 0:
            journal.ecrire(
                db,
                acteur=str(utilisateur.id),
                action="connexion.equipe.code_bloque",
                objet=utilisateur,
            )
            raise TropDEssais("Trop d'essais : demandez un nouveau code.")
        pluriel = "s" if restants > 1 else ""
        raise CodeRefuse(f"Code incorrect. Il reste {restants} essai{pluriel}.")
    magasin.effacer(cle)
    session.code_valide_le = maintenant_utc()
    journal.ecrire(
        db,
        acteur=str(utilisateur.id),
        action="connexion.equipe.code_valide",
        objet=utilisateur,
    )
