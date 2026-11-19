"""Aperçus et vignettes refaits après une recoupe (C5).

Quand l'archiveur coupe une séquence en deux, l'ancien aperçu couvrait les deux moitiés :
il est effacé tout de suite (API), puis refait ici pour les nouvelles bornes. Ainsi une
moitié bloquée (retrait, accord manquant) ne se retrouve jamais dans l'aperçu public
de l'autre (règles 1 et 10).

Règle 2 : l'original n'est qu'une entrée de ffmpeg ; les dérivés vont dans `derives/`,
sous une clé neuve (jamais celle d'une autre séquence).
"""

from __future__ import annotations

import uuid
from pathlib import Path

from app.core.db import SessionLocal
from app.models import Archive, Sequence
from app.services import stockage
from sqlalchemy import select


def regenerer_apercus(archive_id: str) -> int:
    """Refait l'aperçu et la vignette des séquences de l'archive qui n'en ont plus."""
    from pipelines.decoupage import creer_apercu, envoyer_derive

    with SessionLocal() as db:
        archive = db.get(Archive, uuid.UUID(archive_id))
        if archive is None:
            return 0
        sequences = list(
            db.scalars(
                select(Sequence).where(
                    Sequence.archive_id == archive.id, Sequence.cle_apercu.is_(None)
                )
            )
        )
        if not sequences:
            return 0
        with stockage.dossier_temporaire() as dossier:
            source = stockage.telecharger(
                archive.cle_original,
                Path(dossier) / ("original" + Path(archive.cle_original).suffix),
            )
            for sequence in sequences:
                apercu, vignette = creer_apercu(
                    str(source),
                    sequence.debut_s,
                    sequence.fin_s,
                    dossier,
                    prefixe=str(sequence.id),
                )
                base = f"{archive.id}/sequences/{sequence.id}/{uuid.uuid4().hex[:8]}"
                envoyer_derive(apercu, f"{base}/apercu.mp4", "video/mp4")
                envoyer_derive(vignette, f"{base}/vignette.jpg", "image/jpeg")
                sequence.cle_apercu = f"{base}/apercu.mp4"
                sequence.cle_vignette = f"{base}/vignette.jpg"
        db.commit()
        return len(sequences)
