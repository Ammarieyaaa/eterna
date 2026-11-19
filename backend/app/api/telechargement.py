"""Téléchargement en haute qualité d'une séquence licenciée (P-10, écran B7)."""

import uuid
from typing import Annotated, Any, Literal

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.db import get_db
from app.core.security import utilisateur_courant
from app.models import Licence, Utilisateur
from app.services import journal, stockage
from app.services import telechargement as svc

router = APIRouter(prefix="/licences", tags=["licences"])

FILE_TACHES = "eterna"
TACHE_TELECHARGEMENT = "telechargements.preparer_telechargement"


def file_telechargement() -> Any:
    """File RQ du worker. Remplacée par une file simulée dans les tests."""
    from redis import Redis
    from rq import Queue

    return Queue(FILE_TACHES, connection=Redis.from_url(settings.redis_url))


def lire_tache() -> Any:
    """Lecture d'une tâche RQ par son identifiant. Remplacée dans les tests."""
    from redis import Redis
    from rq.job import Job

    connexion = Redis.from_url(settings.redis_url)
    return lambda tache_id: Job.fetch(tache_id, connection=connexion)


def _licence_du_createur(
    licence_id: uuid.UUID,
    utilisateur: Annotated[Utilisateur, Depends(utilisateur_courant)],
    db: Annotated[Session, Depends(get_db)],
) -> Licence:
    licence = db.get(Licence, licence_id)
    if licence is None or (
        licence.createur_id != utilisateur.id and utilisateur.role != "admin"
    ):
        raise HTTPException(404, "Licence introuvable.")
    return licence


Proprietaire = Annotated[Licence, Depends(_licence_du_createur)]


def _avec_droit(licence: Licence) -> None:
    try:
        svc.verifier_droit(licence)
    except svc.TelechargementRefuse as refus:
        raise HTTPException(status.HTTP_403_FORBIDDEN, str(refus)) from None


@router.get("/{licence_id}/telechargement/options")
def options(licence: Proprietaire, db: Annotated[Session, Depends(get_db)]) -> dict:
    """Qualités, sous-titres et durée proposés pour cette licence (403 si elle n'y donne pas droit)."""
    _avec_droit(licence)
    return svc.options(db, licence)


class DemandeTelechargement(BaseModel):
    model_config = ConfigDict(extra="forbid")

    qualite: Literal["originale", "1080p", "720p"] = "originale"
    sous_titres: Literal["incrustes", "fichier", "sans"] = "sans"
    langue: str | None = Field(default=None, max_length=10)
    marge: bool = False
    restauree: bool = False


@router.post("/{licence_id}/telechargement", status_code=status.HTTP_202_ACCEPTED)
def demander(
    corps: DemandeTelechargement,
    licence: Proprietaire,
    utilisateur: Annotated[Utilisateur, Depends(utilisateur_courant)],
    db: Annotated[Session, Depends(get_db)],
    file: Annotated[Any, Depends(file_telechargement)],
) -> dict:
    """Met la préparation du fichier en file ; chaque téléchargement va au journal."""
    _avec_droit(licence)
    if corps.sous_titres != "sans" and not corps.langue:
        raise HTTPException(422, "Choisissez la langue des sous-titres.")
    if corps.restauree and not svc.options(db, licence)["restauration_disponible"]:
        raise HTTPException(
            422, "Aucune version restaurée n'existe pour cette séquence."
        )
    tache = file.enqueue(
        TACHE_TELECHARGEMENT, str(licence.id), corps.model_dump(), job_timeout=900
    )
    journal.ecrire(
        db,
        acteur=str(utilisateur.id),
        action="licence.telechargement",
        objet=licence,
        details={**corps.model_dump(), "tache_id": tache.id},
    )
    db.commit()
    return {"tache_id": tache.id}


@router.get("/{licence_id}/telechargement/{tache_id}")
def suivre(
    tache_id: str,
    licence: Proprietaire,
    lire: Annotated[Any, Depends(lire_tache)],
) -> dict:
    """État de la préparation ; une fois prête, liens signés valables quelques minutes."""
    _avec_droit(licence)
    try:
        tache = lire(tache_id)
    except Exception:  # noqa: BLE001 — tâche expirée ou inconnue
        raise HTTPException(
            404, "Préparation introuvable : relancez le téléchargement."
        ) from None
    if not tache.args or tache.args[0] != str(licence.id):
        raise HTTPException(404, "Préparation introuvable.")
    # rq renvoie une énumération (JobStatus) : on compare sa valeur, pas son nom.
    brut = tache.get_status()
    statut = str(getattr(brut, "value", brut))
    if statut == "finished":
        cles = tache.result or {}
        return {
            "statut": "pret",
            "liens": {
                nom: stockage.lien_signe(
                    cle, nom_fichier=f"eterna-{licence.numero}-{cle.rsplit('/', 1)[-1]}"
                )
                for nom, cle in cles.items()
            },
            "expire_dans_s": settings.lien_signe_duree_secondes,
        }
    if statut in ("failed", "stopped", "canceled"):
        return {
            "statut": "echec",
            "message": "La préparation du fichier a échoué. Réessayez.",
        }
    return {"statut": "en_cours"}
