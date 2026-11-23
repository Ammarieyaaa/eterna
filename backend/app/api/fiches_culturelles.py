"""Fiche culturelle d'une séquence (P-15) : demandée par un créateur, contrôlée par l'archiveur.

- Règle 1 : seulement pour une séquence visible.
- Règle 5 : préparée par le worker avec un glossaire local ; rien ne sort.
- Règle 7 : chaque repère est une phrase recopiée de sa source, avec le passage où le
  sujet est cité ; sinon rien.
- La fiche n'est pas relue par l'archiveur : elle n'est montrée qu'au créateur qui l'a
  demandée, à l'archiveur de la séquence et à l'équipe. L'archiveur peut la retirer ;
  ensuite, plus aucune fiche n'est préparée pour cette séquence.
- Règle 12 : demande et retrait au journal (la préparation y est inscrite par le worker).
  Chaque PDF émis y laisse son code et l'empreinte du fichier : c'est ce que compare la
  vérification publique. Elle ne dit jamais qui a demandé le document, et ne montre plus
  le contenu d'une fiche retirée ou d'une séquence qui n'est plus visible (règle 10).
"""

import hashlib
import secrets
import uuid
from datetime import timedelta
from typing import Annotated, Any

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.db import get_db
from app.core.limiter import limiter
from app.core.security import exiger_role, utilisateur_courant
from app.models import Archive, FicheCulturelle, Journal, Sequence, Utilisateur
from app.models.base import maintenant_utc
from app.services import journal, pdf_fiche
from app.services import recherche as service

router = APIRouter(prefix="/sequences", tags=["fiches culturelles"])
routeur_verification = APIRouter(prefix="/verification", tags=["fiches culturelles"])
ACTION_PDF = "fiche_culturelle.pdf"

FILE_TACHES = "eterna"
TACHE_FICHE = "fiche_culturelle.preparer_fiche_culturelle"
# Au-delà, une préparation « en cours » est considérée comme perdue (worker arrêté).
DELAI_PREPARATION = timedelta(minutes=15)

INTROUVABLE = "Cette séquence n'est pas disponible."
RETIREE = "L'archiveur a retiré la fiche culturelle de cette séquence."


def file_fiches() -> Any:
    """File RQ du worker. Remplacée par une file simulée dans les tests."""
    from redis import Redis
    from rq import Queue

    return Queue(FILE_TACHES, connection=Redis.from_url(settings.redis_url))


def _sequence(db: Session, sequence_id: uuid.UUID) -> tuple[Sequence, Archive]:
    sequence = db.get(Sequence, sequence_id)
    archive = db.get(Archive, sequence.archive_id) if sequence else None
    if sequence is None or archive is None:
        raise HTTPException(404, INTROUVABLE)
    return sequence, archive


def _controle(archive: Archive, utilisateur: Utilisateur) -> bool:
    """Vrai pour l'archiveur de la séquence et pour l'équipe."""
    return archive.proprietaire_id == utilisateur.id or utilisateur.role == "admin"


def _retiree(db: Session, sequence_id: uuid.UUID) -> bool:
    return (
        db.scalar(
            select(FicheCulturelle.id).where(
                FicheCulturelle.sequence_id == sequence_id,
                FicheCulturelle.statut == "retiree",
            )
        )
        is not None
    )


def _statut(fiche: FicheCulturelle) -> tuple[str, str | None]:
    if (
        fiche.statut == "en_cours"
        and maintenant_utc() - fiche.cree_le > DELAI_PREPARATION
    ):
        return "echec", "La préparation a pris trop de temps."
    return fiche.statut, fiche.remarque


def _vue(fiche: FicheCulturelle, demandeur: str | None = None) -> dict:
    statut, remarque = _statut(fiche)
    vue = {
        "id": str(fiche.id),
        "statut": statut,
        "affirmations": fiche.affirmations if statut == "prete" else [],
        "sources": fiche.sources if statut == "prete" else [],
        "modele": fiche.modele,
        "remarque": remarque,
        "cree_le": fiche.cree_le.isoformat(),
        "prete_le": fiche.prete_le.isoformat() if fiche.prete_le else None,
    }
    if demandeur is not None:
        vue["demandeur"] = demandeur
    return vue


def _fiche_du_createur(
    db: Session, sequence_id: uuid.UUID, createur_id: uuid.UUID
) -> FicheCulturelle | None:
    return db.scalar(
        select(FicheCulturelle)
        .where(
            FicheCulturelle.sequence_id == sequence_id,
            FicheCulturelle.demandeur_id == createur_id,
            FicheCulturelle.statut != "retiree",
        )
        .order_by(FicheCulturelle.cree_le.desc())
        .limit(1)
    )


@router.get("/{sequence_id}/fiche-culturelle")
def lire(
    sequence_id: uuid.UUID,
    utilisateur: Annotated[Utilisateur, Depends(utilisateur_courant)],
    db: Annotated[Session, Depends(get_db)],
) -> dict:
    """Pour un créateur : sa fiche. Pour l'archiveur et l'équipe : toutes les fiches."""
    sequence, archive = _sequence(db, sequence_id)
    retiree = _retiree(db, sequence.id)
    if _controle(archive, utilisateur):
        lignes = db.execute(
            select(FicheCulturelle, Utilisateur.nom)
            .join(Utilisateur, Utilisateur.id == FicheCulturelle.demandeur_id)
            .where(
                FicheCulturelle.sequence_id == sequence.id,
                FicheCulturelle.statut.in_(("prete", "vide")),
            )
            .order_by(FicheCulturelle.cree_le.desc())
        ).all()
        return {
            "controle": True,
            "peut_demander": False,
            "retiree": retiree,
            "fiches": [_vue(fiche, nom) for fiche, nom in lignes],
        }
    if not service.est_visible(db, sequence.id):
        raise HTTPException(404, INTROUVABLE)
    fiche = None if retiree else _fiche_du_createur(db, sequence.id, utilisateur.id)
    return {
        "controle": False,
        "peut_demander": utilisateur.role == "createur" and not retiree,
        "retiree": retiree,
        "fiche": _vue(fiche) if fiche else None,
    }


@router.post("/{sequence_id}/fiche-culturelle", status_code=status.HTTP_202_ACCEPTED)
@limiter.limit("6/hour")
def demander(
    request: Request,
    sequence_id: uuid.UUID,
    utilisateur: Annotated[Utilisateur, Depends(exiger_role("createur"))],
    db: Annotated[Session, Depends(get_db)],
    file: Annotated[Any, Depends(file_fiches)],
) -> dict:
    """Met la préparation en file. Une fiche prête ou en cours est renvoyée telle quelle ;
    une fiche vide ou en échec est refaite (le glossaire grandit)."""
    sequence, _ = _sequence(db, sequence_id)
    if not service.est_visible(db, sequence.id):
        raise HTTPException(404, INTROUVABLE)
    if _retiree(db, sequence.id):
        raise HTTPException(409, RETIREE)
    fiche = _fiche_du_createur(db, sequence.id, utilisateur.id)
    if fiche is not None and _statut(fiche)[0] not in ("echec", "vide"):
        return _vue(fiche)
    if fiche is None:
        fiche = FicheCulturelle(sequence_id=sequence.id, demandeur_id=utilisateur.id)
        db.add(fiche)
    else:  # nouvel essai après une fiche vide ou en échec
        fiche.statut, fiche.remarque = "en_cours", None
        fiche.cree_le, fiche.prete_le = maintenant_utc(), None
        fiche.affirmations, fiche.sources = [], []
    db.flush()
    journal.ecrire(
        db,
        acteur=str(utilisateur.id),
        action="fiche_culturelle.demandee",
        objet=sequence,
        details={"fiche_id": str(fiche.id)},
    )
    # Validé avant la mise en file : le worker, très rapide, doit trouver la fiche.
    db.commit()
    try:
        file.enqueue(TACHE_FICHE, str(fiche.id), job_timeout=900)
    except Exception:  # noqa: BLE001 (Redis injoignable)
        message = "La préparation n'a pas pu démarrer. Réessayez dans un instant."
        fiche.statut, fiche.remarque = "echec", message
        db.commit()
        raise HTTPException(503, message) from None
    db.refresh(fiche)
    return _vue(fiche)


@router.post("/{sequence_id}/fiche-culturelle/retrait")
def retirer(
    sequence_id: uuid.UUID,
    utilisateur: Annotated[Utilisateur, Depends(utilisateur_courant)],
    db: Annotated[Session, Depends(get_db)],
) -> dict:
    """L'archiveur (ou l'équipe) retire les fiches de la séquence ; plus aucune ensuite."""
    sequence, archive = _sequence(db, sequence_id)
    if not _controle(archive, utilisateur):
        raise HTTPException(404, INTROUVABLE)
    fiches = list(
        db.scalars(
            select(FicheCulturelle).where(
                FicheCulturelle.sequence_id == sequence.id,
                FicheCulturelle.statut != "retiree",
            )
        )
    )
    if not fiches:
        raise HTTPException(404, "Aucune fiche culturelle à retirer.")
    maintenant = maintenant_utc()
    for fiche in fiches:
        fiche.statut = "retiree"
        fiche.retiree_par, fiche.retiree_le = utilisateur.id, maintenant
    journal.ecrire(
        db,
        acteur=str(utilisateur.id),
        action="fiche_culturelle.retiree",
        objet=sequence,
        details={"fiches": len(fiches)},
    )
    db.commit()
    return {"retiree": True, "fiches": len(fiches)}


# --- PDF vérifiable ------------------------------------------------------------------


@router.get("/{sequence_id}/fiche-culturelle.pdf")
@limiter.limit("20/hour")
def telecharger_pdf(
    request: Request,
    sequence_id: uuid.UUID,
    utilisateur: Annotated[Utilisateur, Depends(exiger_role("createur"))],
    db: Annotated[Session, Depends(get_db)],
) -> Response:
    """La fiche du créateur en PDF, avec un code de vérification propre à ce fichier."""
    sequence, archive = _sequence(db, sequence_id)
    if not service.est_visible(db, sequence.id):
        raise HTTPException(404, INTROUVABLE)
    if _retiree(db, sequence.id):
        raise HTTPException(409, RETIREE)
    fiche = _fiche_du_createur(db, sequence.id, utilisateur.id)
    if fiche is None or fiche.statut != "prete":
        raise HTTPException(404, "Aucune fiche culturelle prête pour cette séquence.")

    # 60 bits au hasard : le code ne se devine pas.
    brut = secrets.token_hex(8)[:15].upper()
    code = "ETR-FC-" + "-".join(brut[i : i + 5] for i in range(0, 15, 5))
    proprietaire = db.get(Utilisateur, archive.proprietaire_id)
    contenu = pdf_fiche.generer_fiche_culturelle(
        code=code,
        emise_le=maintenant_utc(),
        sequence_titre=sequence.titre or "(sans titre)",
        sequence_id=str(sequence.id),
        archive_titre=archive.titre,
        archiveur=proprietaire.organisation or proprietaire.nom,
        affirmations=fiche.affirmations,
        sources=fiche.sources,
    )
    journal.ecrire(
        db,
        acteur=str(utilisateur.id),
        action=ACTION_PDF,
        objet=sequence,
        details={
            "fiche_id": str(fiche.id),
            "code": code,
            "empreinte_fichier": hashlib.sha256(contenu).hexdigest(),
        },
    )
    db.commit()
    return Response(
        content=contenu,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f'attachment; filename="eterna-fiche-{code}.pdf"',
            "Cache-Control": "no-store",
        },
    )


def _document_emis(db: Session, champ: str, valeur: str) -> dict:
    """Ce qu'Eterna a émis sous ce code ou cette empreinte ; 404 sinon."""
    emission = db.scalar(
        select(Journal)
        .where(Journal.action == ACTION_PDF, Journal.details[champ].astext == valeur)
        .limit(1)
    )
    if emission is None:
        raise HTTPException(404, "Aucun document émis par Eterna ne correspond.")
    vue = {
        "code": emission.details["code"],
        "emis_le": emission.horodatage.isoformat(),
        "valable": False,
    }
    fiche = db.get(FicheCulturelle, uuid.UUID(emission.details["fiche_id"]))
    if (
        fiche is None
        or fiche.statut != "prete"
        or _retiree(db, fiche.sequence_id)
        or not service.est_visible(db, fiche.sequence_id)
    ):
        return vue
    sequence = db.get(Sequence, fiche.sequence_id)
    return vue | {
        "valable": True,
        "sequence": sequence.titre,
        "affirmations": fiche.affirmations,
        "sources": fiche.sources,
    }


@routeur_verification.get("/documents/{code}")
@limiter.limit("30/minute")
def verifier_code(
    request: Request, code: str, db: Annotated[Session, Depends(get_db)]
) -> dict:
    """Publique : le contenu émis sous ce code, à comparer au document reçu."""
    return _document_emis(db, "code", code.strip().upper())


@routeur_verification.get("/fichiers/{empreinte}")
@limiter.limit("30/minute")
def verifier_fichier(
    request: Request, empreinte: str, db: Annotated[Session, Depends(get_db)]
) -> dict:
    """Publique : un fichier est authentique si son empreinte SHA-256 est au journal.

    L'empreinte est calculée dans le navigateur : le fichier n'est jamais envoyé.
    """
    return _document_emis(db, "empreinte_fichier", empreinte.strip().lower())
