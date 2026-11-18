"""Favoris du compte connecté (B2, B3, B8)."""

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.security import utilisateur_courant
from app.models import Favori, Utilisateur
from app.services.recherche import est_visible

router = APIRouter(prefix="/favoris", tags=["favoris"])

Connecte = Annotated[Utilisateur, Depends(utilisateur_courant)]
Base = Annotated[Session, Depends(get_db)]


@router.get("")
def mes_favoris(utilisateur: Connecte, db: Base) -> list[str]:
    """Identifiants des séquences mises en favori."""
    return [
        str(i)
        for i in db.scalars(
            select(Favori.sequence_id)
            .where(Favori.utilisateur_id == utilisateur.id)
            .order_by(Favori.cree_le.desc())
        )
    ]


@router.post("/{sequence_id}", status_code=status.HTTP_204_NO_CONTENT)
def ajouter(sequence_id: uuid.UUID, utilisateur: Connecte, db: Base) -> None:
    """Ajoute un favori. Seule une séquence visible peut l'être (règles 1 et 10)."""
    if not est_visible(db, sequence_id):
        raise HTTPException(404, "Cette séquence n'est pas disponible.")
    deja = db.scalar(
        select(Favori).where(
            Favori.utilisateur_id == utilisateur.id, Favori.sequence_id == sequence_id
        )
    )
    if deja is None:
        db.add(Favori(utilisateur_id=utilisateur.id, sequence_id=sequence_id))
        db.commit()


@router.delete("/{sequence_id}", status_code=status.HTTP_204_NO_CONTENT)
def retirer(sequence_id: uuid.UUID, utilisateur: Connecte, db: Base) -> None:
    db.execute(
        delete(Favori).where(
            Favori.utilisateur_id == utilisateur.id, Favori.sequence_id == sequence_id
        )
    )
    db.commit()
