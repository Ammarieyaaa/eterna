"""Journal immuable (règle 12 : on ajoute, on n'efface jamais).

Un déclencheur SQL (migration 0001) refuse UPDATE, DELETE et TRUNCATE.
Chaque ligne porte l'empreinte de la précédente : `app.services.journal.verifier_chaine`
détecte toute altération. Pas de clé étrangère : le journal ne doit jamais empêcher
ni subir la suppression d'un autre objet.
"""

from datetime import datetime
from typing import Any

from sqlalchemy import BigInteger, DateTime, Identity, String, text
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base


class Journal(Base):
    __tablename__ = "journal"

    id: Mapped[int] = mapped_column(
        BigInteger, Identity(always=False), primary_key=True
    )
    horodatage: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=text("now()")
    )
    # Identifiant de l'utilisateur, ou « systeme » pour le worker.
    acteur: Mapped[str] = mapped_column(String(100))
    action: Mapped[str] = mapped_column(String(100), index=True)
    objet_type: Mapped[str | None] = mapped_column(String(50))
    objet_id: Mapped[str | None] = mapped_column(String(100))
    details: Mapped[dict[str, Any]] = mapped_column(
        JSONB, default=dict, server_default=text("'{}'::jsonb")
    )
    empreinte_precedente: Mapped[str] = mapped_column(String(64))
    empreinte: Mapped[str] = mapped_column(String(64), unique=True)
