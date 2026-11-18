"""Fiche publique d'une séquence (B3)."""

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.services import recherche as service

router = APIRouter(prefix="/sequences", tags=["sequences"])


@router.get("/{sequence_id}")
def fiche(sequence_id: uuid.UUID, db: Annotated[Session, Depends(get_db)]) -> dict:
    """Fiche d'une séquence visible. Sinon 404, sans dire pourquoi (règles 1 et 10)."""
    resultat = service.fiche(db, sequence_id)
    if resultat is None:
        raise HTTPException(404, "Cette séquence n'est pas disponible.")
    return resultat
