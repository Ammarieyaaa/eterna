"""Indicateurs du tableau de bord de l'archiveur (C1).

Tout est calculé pour l'archiveur connecté seulement (ses archives, ses séquences,
ses licences vendues). Les montants sont en millimes ; la part de l'archiveur est
celle enregistrée sur chaque licence par l'API (règle 11 : 70 %).
"""

from datetime import datetime, timedelta
from typing import Annotated

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.security import exiger_role
from app.models import Archive, Licence, Sequence, Utilisateur
from app.models.base import maintenant_utc
from app.models.signatures import Attestation

router = APIRouter(prefix="/archiveur", tags=["archiveur"])

Archiveur = Annotated[Utilisateur, Depends(exiger_role("archiveur"))]
Base = Annotated[Session, Depends(get_db)]


class Resume(BaseModel):
    secondes_archives: float
    secondes_archives_semaine: float
    sequences_publiees: int
    sequences_publiees_semaine: int
    sequences_a_verifier: int
    revenus_mois_millimes: int
    part_archiveur_pourcent: int = 70


def debut_du_mois(maintenant: datetime) -> datetime:
    return maintenant.replace(day=1, hour=0, minute=0, second=0, microsecond=0)


@router.get("/resume", response_model=Resume)
def resume(utilisateur: Archiveur, db: Base) -> Resume:
    """Heures d'archives, séquences publiées, à vérifier, revenus du mois (C1)."""
    maintenant = maintenant_utc()
    semaine = maintenant - timedelta(days=7)
    mes_archives = select(Archive.id).where(Archive.proprietaire_id == utilisateur.id)

    def secondes(depuis: datetime | None = None) -> float:
        requete = select(func.coalesce(func.sum(Archive.duree_s), 0.0)).where(
            Archive.proprietaire_id == utilisateur.id
        )
        if depuis is not None:
            requete = requete.where(Archive.cree_le >= depuis)
        return float(db.scalar(requete) or 0)

    publiees = db.scalar(
        select(func.count(Sequence.id)).where(
            Sequence.archive_id.in_(mes_archives), Sequence.statut == "publiee"
        )
    )
    # « Cette semaine » : séquences publiées d'une archive signée ces 7 derniers jours.
    publiees_semaine = db.scalar(
        select(func.count(Sequence.id)).where(
            Sequence.statut == "publiee",
            Sequence.archive_id.in_(
                select(Attestation.archive_id).where(
                    Attestation.archive_id.in_(mes_archives),
                    Attestation.signe_le >= semaine,
                )
            ),
        )
    )
    a_verifier = db.scalar(
        select(func.count(Sequence.id))
        .join(Archive, Archive.id == Sequence.archive_id)
        .where(
            Archive.proprietaire_id == utilisateur.id, Archive.statut == "a_verifier"
        )
    )
    revenus = db.scalar(
        select(func.coalesce(func.sum(Licence.part_archiveur_millimes), 0))
        .join(Sequence, Sequence.id == Licence.sequence_id)
        .where(
            Sequence.archive_id.in_(mes_archives),
            Licence.statut == "active",
            Licence.cree_le >= debut_du_mois(maintenant),
        )
    )
    return Resume(
        secondes_archives=secondes(),
        secondes_archives_semaine=secondes(semaine),
        sequences_publiees=int(publiees or 0),
        sequences_publiees_semaine=int(publiees_semaine or 0),
        sequences_a_verifier=int(a_verifier or 0),
        revenus_mois_millimes=int(revenus or 0),
    )
