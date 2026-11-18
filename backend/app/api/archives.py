"""Routes des archives : dépôt (C3), liste (C2), fiche et préparation (C4).

Réservées aux archiveurs ; un archiveur ne voit que ses propres archives (404 sinon).
"""

import json
import uuid
from pathlib import Path
from typing import Annotated, Any

from fastapi import (
    APIRouter,
    Depends,
    File,
    Form,
    HTTPException,
    Request,
    UploadFile,
    status,
)
from pydantic import ValidationError
from redis.exceptions import RedisError
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.db import get_db
from app.core.limiter import limiter
from app.core.security import exiger_proprietaire_archive, exiger_role
from app.models import Archive, TachePreparation, Utilisateur
from app.schemas.archives import ArchiveResume, EtapePreparation, Preparation
from app.services import journal, stockage
from app.services.preparation import ETAPES, OptionsIA, etapes_prevues

router = APIRouter(prefix="/archives", tags=["archives"])

FILE_TACHES = "eterna"
# Chemin de la tâche dans le worker (importée par son nom : l'API n'embarque pas le worker).
TACHE_PREPARER = "taches.preparer_archive"
MAX_FORMULAIRES = 20

archiveur = exiger_role("archiveur")


def file_preparation() -> Any:
    """File RQ du worker. Remplacée par une file simulée dans les tests."""
    from redis import Redis
    from rq import Queue

    return Queue(FILE_TACHES, connection=Redis.from_url(settings.redis_url))


def _langues(texte: str | None) -> list[str]:
    return list(
        dict.fromkeys(v.strip().lower() for v in (texte or "").split(",") if v.strip())
    )[:10]


def _options(texte: str | None) -> OptionsIA:
    try:
        return OptionsIA.model_validate(json.loads(texte or "{}"))
    except (ValueError, ValidationError):
        raise HTTPException(422, "Les options de l'IA sont illisibles.") from None


@router.post("", status_code=status.HTTP_201_CREATED, response_model=ArchiveResume)
@limiter.limit("20/hour")
def deposer(
    request: Request,
    fichier: Annotated[UploadFile, File(description="Vidéo ou enregistrement audio")],
    titre: Annotated[str, Form(min_length=1, max_length=300)],
    conditions_acceptees: Annotated[bool, Form()],
    utilisateur: Annotated[Utilisateur, Depends(archiveur)],
    db: Annotated[Session, Depends(get_db)],
    file: Annotated[Any, Depends(file_preparation)],
    annee: Annotated[int | None, Form(ge=1880, le=2100)] = None,
    lieu: Annotated[str | None, Form(max_length=200)] = None,
    langues: Annotated[
        str | None, Form(description="Codes séparés par des virgules")
    ] = None,
    description: Annotated[str | None, Form(max_length=5000)] = None,
    options: Annotated[str | None, Form(description="Options de l'IA, en JSON")] = None,
    droits_detenus: Annotated[bool, Form()] = False,
    accord_personnes: Annotated[bool, Form()] = False,
    formulaires_accord: Annotated[list[UploadFile] | None, File()] = None,
) -> Archive:
    """Dépose une archive : original intact, empreinte, options, puis préparation."""
    if not conditions_acceptees:
        raise HTTPException(422, "Vous devez accepter les conditions de dépôt.")
    options_ia = _options(options)
    formulaires = [f for f in (formulaires_accord or []) if f.filename]
    if len(formulaires) > MAX_FORMULAIRES:
        raise HTTPException(422, "Trop de formulaires d'accord (20 au plus).")

    with stockage.dossier_temporaire() as dossier:
        try:
            verifie = stockage.verifier_fichier(
                fichier.file, fichier.filename, fichier.content_type, Path(dossier)
            )
        except stockage.FichierRefuse as refus:
            raise HTTPException(422, str(refus)) from None
        cle = stockage.deposer_original(verifie)

    archive_id = uuid.uuid4()
    cles_formulaires = [
        stockage.deposer_document(f.file, f.filename, f"accords/{archive_id}")
        for f in formulaires
    ]
    etapes = etapes_prevues(options_ia)
    archive = Archive(
        id=archive_id,
        proprietaire_id=utilisateur.id,
        titre=titre.strip(),
        annee=annee,
        lieu=lieu.strip() if lieu else None,
        langues=_langues(langues),
        description=description.strip() if description else None,
        cle_original=cle,
        empreinte_sha256=verifie.empreinte_sha256,
        duree_s=verifie.duree_s,
        statut="en_preparation",
        options_ia=options_ia.model_dump(),
        droits_detenus=droits_detenus,
        accord_personnes=accord_personnes,
    )
    db.add(archive)
    db.flush()
    db.add_all(TachePreparation(archive_id=archive.id, etape=e) for e in etapes)
    journal.ecrire(
        db,
        acteur=str(utilisateur.id),
        action="archive.depot",
        objet=archive,
        details={
            "empreinte_sha256": verifie.empreinte_sha256,
            "taille_octets": verifie.taille,
            "duree_s": verifie.duree_s,
            "etapes": etapes,
            "formulaires_accord": cles_formulaires,
            "droits_detenus": droits_detenus,
            "accord_personnes": accord_personnes,
        },
    )
    db.commit()

    try:
        file.enqueue(TACHE_PREPARER, str(archive.id), job_timeout=6 * 3600)
    except (RedisError, OSError):
        premiere = db.scalars(
            select(TachePreparation).where(
                TachePreparation.archive_id == archive.id,
                TachePreparation.etape == etapes[0],
            )
        ).one()
        premiere.message = "La file de préparation est indisponible : réessayer."
        db.commit()
        raise HTTPException(
            503, "L'archive est enregistrée, mais sa préparation n'a pas pu démarrer."
        ) from None
    db.refresh(archive)
    return archive


@router.get("", response_model=list[ArchiveResume])
def mes_archives(
    utilisateur: Annotated[Utilisateur, Depends(archiveur)],
    db: Annotated[Session, Depends(get_db)],
) -> list[Archive]:
    """Archives de l'archiveur connecté, les plus récentes d'abord (C2)."""
    return list(
        db.scalars(
            select(Archive)
            .where(Archive.proprietaire_id == utilisateur.id)
            .order_by(Archive.cree_le.desc())
        )
    )


@router.get("/{archive_id}", response_model=ArchiveResume)
def une_archive(
    archive: Annotated[Archive, Depends(exiger_proprietaire_archive)],
) -> Archive:
    return archive


@router.get("/{archive_id}/preparation", response_model=Preparation)
def preparation(
    archive: Annotated[Archive, Depends(exiger_proprietaire_archive)],
    db: Annotated[Session, Depends(get_db)],
) -> Preparation:
    """Chaque étape choisie et sa progression, dans l'ordre (écran C4)."""
    taches = {
        t.etape: t
        for t in db.scalars(
            select(TachePreparation).where(TachePreparation.archive_id == archive.id)
        )
    }
    etapes = [
        EtapePreparation(
            etape=e,
            libelle=ETAPES[e],
            statut=taches[e].statut,
            progression=taches[e].progression,
            message=taches[e].message,
        )
        for e in ETAPES
        if e in taches
    ]
    progression = (
        round(sum(e.progression for e in etapes) / len(etapes)) if etapes else 0
    )
    return Preparation(
        archive_id=archive.id,
        statut_archive=archive.statut,
        progression=progression,
        etapes=etapes,
    )
