"""Archives déposées et tâches de préparation par l'IA."""

import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import (
    ARRAY,
    Boolean,
    CheckConstraint,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
    text,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import AvecCreation, AvecId, Base, choix, maintenant_utc

STATUTS_ARCHIVE = ("depose", "en_preparation", "a_verifier", "publiee", "bloquee")
STATUTS_TACHE = ("en_attente", "en_cours", "terminee", "echouee")


class Archive(AvecId, AvecCreation, Base):
    __tablename__ = "archive"
    __table_args__ = (
        choix("statut", STATUTS_ARCHIVE),
        CheckConstraint("duree_s IS NULL OR duree_s >= 0", name="duree_positive"),
    )

    proprietaire_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("utilisateur.id", ondelete="RESTRICT"), index=True
    )
    titre: Mapped[str] = mapped_column(String(300))
    annee: Mapped[int | None] = mapped_column(Integer)
    lieu: Mapped[str | None] = mapped_column(String(200))
    # Version restaurée (FFmpeg, couche à part, règle 2) et traitements appliqués.
    cle_restauree: Mapped[str | None] = mapped_column(String(500))
    traitements_restauration: Mapped[list[str] | None] = mapped_column(JSONB)
    langues: Mapped[list[str]] = mapped_column(
        ARRAY(String(10)), default=list, server_default=text("'{}'")
    )
    description: Mapped[str | None] = mapped_column(Text)
    # Règle 2 : l'original est stocké tel quel dans MinIO ; on garde sa clé et son empreinte.
    cle_original: Mapped[str] = mapped_column(String(500))
    empreinte_sha256: Mapped[str] = mapped_column(String(64))
    # Une durée n'est pas un montant : un réel convient.
    duree_s: Mapped[float | None] = mapped_column(Float)
    statut: Mapped[str] = mapped_column(
        String(20), default="depose", server_default=text("'depose'")
    )
    # Règle 8 : ce que l'archiveur autorise l'IA à faire au dépôt.
    options_ia: Mapped[dict[str, Any]] = mapped_column(
        JSONB, default=dict, server_default=text("'{}'::jsonb")
    )
    # Règle 1 : droits inconnus = rien n'est visible.
    droits_detenus: Mapped[bool] = mapped_column(
        Boolean, default=False, server_default=text("false")
    )
    accord_personnes: Mapped[bool] = mapped_column(
        Boolean, default=False, server_default=text("false")
    )
    # Choix de l'archiveur au dépôt : licence éducation gratuite, sur justificatif.
    education_gratuite: Mapped[bool] = mapped_column(
        Boolean, default=True, server_default=text("true")
    )
    modifie_le: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=maintenant_utc,
        onupdate=maintenant_utc,
        server_default=text("now()"),
    )


class TachePreparation(AvecId, AvecCreation, Base):
    """Une étape de préparation (restauration, transcription, découpage…) d'une archive."""

    __tablename__ = "tache_preparation"
    __table_args__ = (
        UniqueConstraint("archive_id", "etape"),
        choix("statut", STATUTS_TACHE),
        CheckConstraint("progression BETWEEN 0 AND 100", name="progression_bornee"),
    )

    archive_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("archive.id", ondelete="CASCADE"), index=True
    )
    etape: Mapped[str] = mapped_column(String(40))
    statut: Mapped[str] = mapped_column(
        String(20), default="en_attente", server_default=text("'en_attente'")
    )
    progression: Mapped[int] = mapped_column(
        Integer, default=0, server_default=text("0")
    )
    message: Mapped[str | None] = mapped_column(Text)
    modifie_le: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=maintenant_utc,
        onupdate=maintenant_utc,
        server_default=text("now()"),
    )
