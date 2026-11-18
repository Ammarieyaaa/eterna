"""Fiche publique d'une séquence (B3)."""

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import PlainTextResponse
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.models import Segment, Sequence, SousTitre
from app.services import recherche as service

router = APIRouter(prefix="/sequences", tags=["sequences"])


def _horodatage_vtt(secondes: float) -> str:
    ms = max(0, round(secondes * 1000))
    h, ms = divmod(ms, 3_600_000)
    m, ms = divmod(ms, 60_000)
    s, ms = divmod(ms, 1000)
    return f"{h:02d}:{m:02d}:{s:02d}.{ms:03d}"


@router.get("/{sequence_id}/sous-titres.vtt", response_class=PlainTextResponse)
def sous_titres_vtt(
    sequence_id: uuid.UUID,
    db: Annotated[Session, Depends(get_db)],
    langue: Annotated[str, Query(max_length=10)] = "fr",
) -> PlainTextResponse:
    """Sous-titres WebVTT du lecteur (B3), timecodes relatifs à la séquence.

    Séquence visible seulement (404 sinon). `langue=original` : la transcription.
    """
    if not service.est_visible(db, sequence_id):
        raise HTTPException(404, "Cette séquence n'est pas disponible.")
    sequence = db.get(Sequence, sequence_id)
    if langue == "original":
        lignes = db.scalars(
            select(Segment)
            .where(Segment.sequence_id == sequence_id)
            .order_by(Segment.debut_s)
        ).all()
    else:
        lignes = db.scalars(
            select(SousTitre)
            .where(SousTitre.sequence_id == sequence_id, SousTitre.langue == langue)
            .order_by(SousTitre.debut_s)
        ).all()
    blocs = ["WEBVTT", ""]
    for ligne in lignes:
        debut = _horodatage_vtt(ligne.debut_s - sequence.debut_s)
        fin = _horodatage_vtt(ligne.fin_s - sequence.debut_s)
        texte = ligne.texte.replace("-->", "→").strip()
        blocs += [f"{debut} --> {fin}", texte, ""]
    return PlainTextResponse("\n".join(blocs), media_type="text/vtt; charset=utf-8")


@router.get("/{sequence_id}")
def fiche(sequence_id: uuid.UUID, db: Annotated[Session, Depends(get_db)]) -> dict:
    """Fiche d'une séquence visible. Sinon 404, sans dire pourquoi (règles 1 et 10)."""
    resultat = service.fiche(db, sequence_id)
    if resultat is None:
        raise HTTPException(404, "Cette séquence n'est pas disponible.")
    return resultat
