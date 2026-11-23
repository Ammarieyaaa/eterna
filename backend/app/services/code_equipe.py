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
    code: str | None  # seulement en mode démo sans e-mail : rien n'est envoyé
    envoye_a: str | None = None  # adresse masquée, quand le code part par e-mail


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
    """Nouveau code pour cette session ; il remplace le précédent et remet les essais à 0.

    E-mail configuré (SMTP_*) : le code part à l'adresse du compte, jamais à l'écran.
    Sinon, en MODE_DEMO seulement, il est affiché (code simulé).
    """
    from app.services import courriel

    par_courriel = courriel.configure()
    if not par_courriel and not settings.mode_demo:
        raise EnvoiImpossible(
            "L'envoi du code n'est pas configuré (SMTP) : contactez l'équipe Eterna."
        )
    code = f"{secrets.randbelow(10**6):06d}"
    magasin.ecrire(
        _cle(session.id), {"empreinte": _empreinte(session.id, code)}, DUREE_CODE_S
    )
    magasin.effacer(f"{_cle(session.id)}:essais")
    if not par_courriel:
        return CodeEnvoye(
            DUREE_CODE_S, fin_telephone(utilisateur.telephone), True, code
        )
    try:
        courriel.envoyer(
            utilisateur.email,
            "Votre code de sécurité Eterna",
            courriel.texte_code(
                code, "accéder à l'espace de l'équipe", DUREE_CODE_S // 60
            ),
        )
    except courriel.EnvoiCourrielImpossible as erreur:
        magasin.effacer(_cle(session.id))
        raise EnvoiImpossible(f"{erreur} Réessayez dans un instant.") from None
    return CodeEnvoye(
        DUREE_CODE_S, None, False, None, courriel.masquer(utilisateur.email)
    )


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
    # Compté avant de comparer, en une opération (essais simultanés compris).
    essais = magasin.incrementer(f"{cle}:essais", DUREE_CODE_S)
    if essais > ESSAIS_MAX:
        raise TropDEssais("Trop d'essais : demandez un nouveau code.")
    if not secrets.compare_digest(etat["empreinte"], _empreinte(session.id, code)):
        restants = ESSAIS_MAX - essais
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
