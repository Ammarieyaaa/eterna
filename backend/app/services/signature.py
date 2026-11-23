"""Signature de l'archiveur (C10) : code à usage unique, attestation, publication.

Règle 9 : rien n'est publié sans la signature (case cochée, nom complet, code).
`signer()` est le SEUL endroit du code qui passe une séquence en « publiee ».
La signature crée une `Attestation` datée dont l'empreinte SHA-256 porte sur son
récapitulatif, et une ligne au journal (règle 12).
"""

from __future__ import annotations

import hashlib
import json
import secrets
import time
import uuid
from dataclasses import dataclass
from typing import Any, Protocol

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models import AccordPersonne, Archive, Attestation, Utilisateur
from app.models.base import maintenant_utc
from app.services import journal
from app.services.verification import etapes_manquantes, sequences_de

DUREE_CODE_S = 10 * 60
ESSAIS_MAX = 5
MOTIF_ACCORD = "accord manquant"


class CodeRefuse(Exception):
    """Code faux, expiré ou absent (400)."""


class TropDEssais(Exception):
    """Plus de 5 essais : il faut demander un nouveau code (429)."""


class SignatureImpossible(Exception):
    """Archive pas prête à être signée (409) ; le message est pour l'archiveur."""

    def __init__(self, message: str, etapes: list[str] | None = None) -> None:
        super().__init__(message)
        self.etapes = etapes or []


# --- Codes à usage unique ----------------------------------------------------------


class MagasinCodes(Protocol):
    def lire(self, cle: str) -> dict[str, Any] | None: ...
    def ecrire(self, cle: str, valeur: dict[str, Any], duree_s: int) -> None: ...
    def effacer(self, cle: str) -> None: ...
    def incrementer(self, cle: str, duree_s: int) -> int: ...


class MagasinRedis:
    """Codes dans Redis, avec expiration : rien n'est gardé en base."""

    def __init__(self, url: str) -> None:
        from redis import Redis

        self.redis = Redis.from_url(url)

    def lire(self, cle: str) -> dict[str, Any] | None:
        brut = self.redis.get(cle)
        return json.loads(brut) if brut else None

    def ecrire(self, cle: str, valeur: dict[str, Any], duree_s: int) -> None:
        self.redis.set(cle, json.dumps(valeur), ex=duree_s)

    def effacer(self, cle: str) -> None:
        self.redis.delete(cle)

    def incrementer(self, cle: str, duree_s: int) -> int:
        # Transaction : des essais envoyés en parallèle sont tous comptés.
        with self.redis.pipeline(transaction=True) as lot:
            lot.incr(cle)
            lot.expire(cle, duree_s)
            return int(lot.execute()[0])


class MagasinMemoire:
    """Pour les tests."""

    def __init__(self) -> None:
        self.valeurs: dict[str, tuple[dict[str, Any], float]] = {}

    def lire(self, cle: str) -> dict[str, Any] | None:
        valeur = self.valeurs.get(cle)
        if valeur is None or valeur[1] < time.time():
            return None
        return valeur[0]

    def ecrire(self, cle: str, valeur: dict[str, Any], duree_s: int) -> None:
        self.valeurs[cle] = (valeur, time.time() + duree_s)

    def effacer(self, cle: str) -> None:
        self.valeurs.pop(cle, None)

    def incrementer(self, cle: str, duree_s: int) -> int:
        actuel = self.lire(cle) or {"n": 0}
        self.ecrire(cle, {"n": actuel["n"] + 1}, duree_s)
        return actuel["n"] + 1


def _cle(archive_id: uuid.UUID, utilisateur_id: uuid.UUID) -> str:
    return f"eterna:signature:{archive_id}:{utilisateur_id}"


def _empreinte_code(archive_id: uuid.UUID, code: str) -> str:
    return hashlib.sha256(
        f"{settings.secret_key}:{archive_id}:{code}".encode()
    ).hexdigest()


@dataclass
class CodeEnvoye:
    expire_dans_s: int
    mode_demo: bool
    code: str | None  # seulement en mode démo sans e-mail : rien n'est envoyé
    envoye_a: str | None = None  # adresse masquée, quand le code part par e-mail


def envoyer_code(
    magasin: MagasinCodes, archive: Archive, utilisateur: Utilisateur
) -> CodeEnvoye:
    """Nouveau code à 6 chiffres, valable 10 minutes, 5 essais ; remplace l'ancien.

    E-mail configuré (SMTP_*) : le code part à l'adresse du compte et n'est jamais
    renvoyé à l'écran. Sinon, en MODE_DEMO seulement, il est affiché (code simulé).
    """
    from app.services import courriel

    par_courriel = courriel.configure()
    if not par_courriel and not settings.mode_demo:
        raise SignatureImpossible(
            "L'envoi du code n'est pas configuré (SMTP) : contactez l'équipe Eterna."
        )
    code = f"{secrets.randbelow(10**6):06d}"
    cle = _cle(archive.id, utilisateur.id)
    magasin.ecrire(cle, {"empreinte": _empreinte_code(archive.id, code)}, DUREE_CODE_S)
    magasin.effacer(f"{cle}:essais")
    if not par_courriel:
        return CodeEnvoye(DUREE_CODE_S, True, code)
    try:
        courriel.envoyer(
            utilisateur.email,
            "Votre code de signature Eterna",
            courriel.texte_code(
                code, f"signer « {archive.titre} »", DUREE_CODE_S // 60
            ),
        )
    except courriel.EnvoiCourrielImpossible as erreur:
        magasin.effacer(cle)  # un code jamais reçu ne doit pas rester valable
        raise SignatureImpossible(f"{erreur} Réessayez dans un instant.") from None
    return CodeEnvoye(DUREE_CODE_S, False, None, courriel.masquer(utilisateur.email))


def verifier_code(
    magasin: MagasinCodes, archive: Archive, utilisateur: Utilisateur, code: str
) -> None:
    """Le code est consommé s'il est bon ; chaque mauvais essai est compté."""
    cle = _cle(archive.id, utilisateur.id)
    etat = magasin.lire(cle)
    if etat is None:
        raise CodeRefuse("Code expiré ou absent : demandez un nouveau code.")
    # Compté avant de comparer, en une opération : 100 essais simultanés en font 100.
    if magasin.incrementer(f"{cle}:essais", DUREE_CODE_S) > ESSAIS_MAX:
        raise TropDEssais("Trop d'essais : demandez un nouveau code.")
    if not secrets.compare_digest(
        etat["empreinte"], _empreinte_code(archive.id, code.strip())
    ):
        raise CodeRefuse("Code incorrect.")
    magasin.effacer(cle)


# --- Attestation et publication -------------------------------------------------


def texte_engagement(
    nom_complet: str,
    organisation: str | None,
    nombre: int,
    relus: list[str],
    prix: bool,
) -> str:
    """Texte de la maquette C10, au neutre (« au nom de » plutôt que « représentante »)."""
    # « Je, Amel Haddad, certifie » : le nom est toujours entre deux virgules.
    au_nom = f", au nom de « {organisation} »," if organisation else ","
    if len(relus) > 1:
        relu = ", ".join(relus[:-1]) + " et " + relus[-1]
    else:
        relu = relus[0] if relus else "le contenu"
    prix_texte = " et fixer moi-même ces prix" if prix else ""
    return (
        f"« Je, {nom_complet}{au_nom} certifie avoir relu {relu} de "
        f"{_sequences_publiees(nombre)}, détenir les droits de cette archive, disposer "
        f"de l'accord des personnes filmées{prix_texte}. "
        "J'assume la responsabilité de ces informations. »"
    )


def _sequences_publiees(nombre: int) -> str:
    """« cette séquence », « ces 10 séquences » ; « cette archive » si rien n'est publié."""
    if nombre == 1:
        return "cette séquence"
    if nombre > 1:
        return f"ces {nombre} séquences"
    return "cette archive"


def empreinte_recapitulatif(recapitulatif: dict[str, Any]) -> str:
    canonique = json.dumps(
        recapitulatif, ensure_ascii=False, sort_keys=True, separators=(",", ":")
    )
    return hashlib.sha256(canonique.encode("utf-8")).hexdigest()


def attestation_intacte(attestation: Attestation) -> bool:
    """L'empreinte enregistrée correspond-elle toujours au récapitulatif ?"""
    return (
        empreinte_recapitulatif(attestation.recapitulatif)
        == attestation.empreinte_sha256
    )


def signer(
    db: Session,
    magasin: MagasinCodes,
    archive: Archive,
    utilisateur: Utilisateur,
    *,
    certifie: bool,
    nom_complet: str,
    code: str,
) -> Attestation:
    """Vérifie tout, puis publie : la seule voie vers « publiee »."""
    if utilisateur.statut_verification != "verifie":
        raise SignatureImpossible(
            "Votre compte doit être vérifié par l'équipe Eterna avant votre première "
            "publication. Vos archives restent prêtes : vous pourrez signer ensuite."
        )
    if archive.statut != "a_verifier":
        raise SignatureImpossible(
            f"Cette archive ne peut pas être signée (statut : {archive.statut})."
        )
    manquantes = etapes_manquantes(db, archive)
    if manquantes:
        raise SignatureImpossible(
            "Toutes les étapes doivent être validées avant de signer.", manquantes
        )
    if not certifie:
        raise SignatureImpossible(
            "Cochez « Je certifie l'exactitude de ces informations »."
        )
    nom_complet = nom_complet.strip()
    if not nom_complet:
        raise SignatureImpossible("Écrivez votre nom complet.")
    sequences = sequences_de(db, archive.id)
    if not archive.education_gratuite and not any(
        s.prix_documentaire_millimes for s in sequences
    ):
        raise SignatureImpossible(
            "Aucun moyen d'obtenir ces séquences : fixez un prix, ou autorisez la "
            "licence éducation gratuite."
        )
    verifier_code(magasin, archive, utilisateur, code)

    sans_accord = {
        a.sequence_id
        for a in db.scalars(
            select(AccordPersonne).where(
                AccordPersonne.sequence_id.in_([s.id for s in sequences]),
                AccordPersonne.statut != "accord",
            )
        )
    }
    publiees, bloquees = [], []
    for sequence in sequences:
        if sequence.id in sans_accord:
            sequence.statut, sequence.motif_blocage = "bloquee", MOTIF_ACCORD
            bloquees.append({"id": str(sequence.id), "motif": MOTIF_ACCORD})
        else:
            sequence.statut, sequence.motif_blocage = "publiee", None
            publiees.append({"id": str(sequence.id), "titre": sequence.titre})
    archive.statut = "publiee"

    options = archive.options_ia or {}
    relus = ["la transcription"]
    if options.get("titres", True):
        relus.insert(0, "les titres, les descriptions")
    if any(e == "sous_titres" for e in (sequences[0].validations or {})):
        relus.append("les sous-titres")
    prix = [
        s.prix_documentaire_millimes for s in sequences if s.prix_documentaire_millimes
    ]
    signe_le = maintenant_utc()
    recapitulatif = {
        "archive": {
            "id": str(archive.id),
            "titre": archive.titre,
            "empreinte_original_sha256": archive.empreinte_sha256,
        },
        "signataire": {"id": str(utilisateur.id), "nom_complet": nom_complet},
        "signe_le": signe_le.isoformat(),
        "sequences_publiees": publiees,
        "sequences_bloquees": bloquees,
        "etapes_validees": sorted(sequences[0].validations or {}),
        "prix_millimes": {"min": min(prix), "max": max(prix)} if prix else None,
        "usages": [
            u
            for u in ("documentaire", "education", "reseaux")
            if (archive.education_gratuite if u == "education" else bool(prix))
        ],
    }
    attestation = Attestation(
        archive_id=archive.id,
        signataire_id=utilisateur.id,
        nom_complet=nom_complet,
        texte_engagement=texte_engagement(
            nom_complet,
            utilisateur.organisation,
            len(publiees),
            relus,
            bool(prix),
        ),
        recapitulatif=recapitulatif,
        empreinte_sha256=empreinte_recapitulatif(recapitulatif),
        signe_le=signe_le,
    )
    db.add(attestation)
    db.flush()
    journal.ecrire(
        db,
        acteur=str(utilisateur.id),
        action="archive.signature",
        objet=archive,
        details={
            "attestation_id": str(attestation.id),
            "empreinte_recapitulatif": attestation.empreinte_sha256,
            "publiees": len(publiees),
            "bloquees": len(bloquees),
        },
    )
    return attestation
