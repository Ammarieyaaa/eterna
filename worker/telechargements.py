"""Tâche RQ du téléchargement en haute qualité (P-10), mise en file par l'API.

Elle découpe la séquence depuis une copie de l'original et dépose le fichier dans
`derives/` (règle 2 : l'original n'est jamais modifié). Le résultat (les clés des
fichiers) est lu par l'API, qui renvoie un lien signé de quelques minutes.
"""

from __future__ import annotations

import uuid
from pathlib import Path

from app.core.db import SessionLocal
from app.services import stockage
from app.services.telechargement import Choix, produire


def preparer_telechargement(licence_id: str, choix: dict) -> dict:
    """Point d'entrée RQ (file `eterna`)."""
    with SessionLocal() as db, stockage.dossier_temporaire() as dossier:
        return produire(db, uuid.UUID(licence_id), Choix(**choix), Path(dossier))
