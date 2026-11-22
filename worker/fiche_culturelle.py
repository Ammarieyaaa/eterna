"""Tâche RQ de la fiche culturelle (P-15), mise en file par l'API.

La fiche est préparée par le modèle local (règle 5) à partir de sources citées (règle 7) ;
elle reste une couche séparée, la séquence n'est jamais modifiée (règle 2).
"""

from __future__ import annotations

import uuid

from app.core.db import SessionLocal

from pipelines.fiche_culturelle import preparer


def preparer_fiche_culturelle(fiche_id: str) -> str | None:
    """Point d'entrée RQ (file `eterna`). Renvoie le statut de la fiche."""
    with SessionLocal() as db:
        statut = preparer(db, uuid.UUID(fiche_id))
        db.commit()
        return statut
