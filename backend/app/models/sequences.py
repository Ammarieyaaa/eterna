"""Séquences, segments de transcription, sous-titres et accords des personnes filmées.

La recherche ne lit jamais la table `sequence` directement : elle passe par la vue
`sequences_visibles` (migration 0001), qui applique les règles 1 et 10.
"""

import uuid
from datetime import datetime
from typing import Any

from pgvector.sqlalchemy import Vector
from sqlalchemy import (
    ARRAY,
    BigInteger,
    Boolean,
    CheckConstraint,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
    text,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import AvecCreation, AvecId, Base, choix, maintenant_utc

STATUTS_SEQUENCE = ("brouillon", "publiee", "bloquee")
STATUTS_ACCORD = ("accord", "manquant", "refuse")
DIMENSION_VECTEUR = 768


class Sequence(AvecId, AvecCreation, Base):
    __tablename__ = "sequence"
    __table_args__ = (
        UniqueConstraint("archive_id", "numero"),
        choix("statut", STATUTS_SEQUENCE),
        CheckConstraint("fin_s > debut_s", name="bornes_ordonnees"),
        CheckConstraint(
            "prix_documentaire_millimes IS NULL OR prix_documentaire_millimes >= 0",
            name="prix_positif",
        ),
    )

    archive_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("archive.id", ondelete="CASCADE"), index=True
    )
    numero: Mapped[int] = mapped_column(Integer)
    debut_s: Mapped[float] = mapped_column(Float)
    fin_s: Mapped[float] = mapped_column(Float)
    raison_coupure: Mapped[str | None] = mapped_column(String(100))
    titre: Mapped[str | None] = mapped_column(String(300))
    description: Mapped[str | None] = mapped_column(Text)
    lieu: Mapped[str | None] = mapped_column(String(200))
    annee: Mapped[int | None] = mapped_column(Integer)
    mots_cles: Mapped[list[str]] = mapped_column(
        ARRAY(String(100)), default=list, server_default=text("'{}'")
    )
    # Validation de l'archiveur par étape, par exemple
    # {"transcription": {"par": "<uuid>", "le": "2026-11-18T10:00:00+00:00"}}.
    # Règle 6 : une étape absente est « non relue ».
    validations: Mapped[dict[str, Any]] = mapped_column(
        JSONB, default=dict, server_default=text("'{}'::jsonb")
    )
    # Montant en millimes (90 DT = 90000). Jamais de réel pour l'argent.
    prix_documentaire_millimes: Mapped[int | None] = mapped_column(BigInteger)
    # Proposition de prix de l'IA (P-05), à part des validations de l'archiveur :
    # {"prix_documentaire_millimes", "fourchette_basse_millimes", "fourchette_haute_millimes",
    #  "prix_reseaux_millimes", "raison", "propose_par": "ia"}. L'archiveur décide en C9.
    prix_propose: Mapped[dict[str, Any] | None] = mapped_column(JSONB)
    statut: Mapped[str] = mapped_column(
        String(20), default="brouillon", server_default=text("'brouillon'")
    )
    motif_blocage: Mapped[str | None] = mapped_column(Text)
    cle_apercu: Mapped[str | None] = mapped_column(String(500))
    cle_vignette: Mapped[str | None] = mapped_column(String(500))
    modifie_le: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=maintenant_utc,
        onupdate=maintenant_utc,
        server_default=text("now()"),
    )


class Segment(AvecId, Base):
    """Passage transcrit (couche produite par l'IA, règle 2) et son vecteur de recherche.

    La transcription (P-02) a lieu avant le découpage : le segment est d'abord rattaché
    à son archive seule, puis le découpage (P-03) remplit `sequence_id`.
    Règle 6 : un segment est « non relu » tant que sa séquence n'a pas de validation
    « transcription » (`Sequence.validations`) ; sans séquence, il n'est jamais relu.
    """

    __tablename__ = "segment"
    __table_args__ = (
        CheckConstraint("fin_s >= debut_s", name="bornes_ordonnees"),
        Index(
            "ix_segment_vecteur_hnsw",
            "vecteur",
            postgresql_using="hnsw",
            postgresql_ops={"vecteur": "vector_cosine_ops"},
        ),
    )

    archive_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("archive.id", ondelete="CASCADE"), index=True
    )
    sequence_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("sequence.id", ondelete="CASCADE"), index=True
    )
    debut_s: Mapped[float] = mapped_column(Float)
    fin_s: Mapped[float] = mapped_column(Float)
    texte: Mapped[str] = mapped_column(Text)
    langue: Mapped[str | None] = mapped_column(String(10))
    confiance: Mapped[float | None] = mapped_column(Float)
    mots_incertains: Mapped[list[Any]] = mapped_column(
        JSONB, default=list, server_default=text("'[]'::jsonb")
    )
    vecteur: Mapped[list[float] | None] = mapped_column(Vector(DIMENSION_VECTEUR))


class SousTitre(AvecId, Base):
    __tablename__ = "sous_titre"
    __table_args__ = (CheckConstraint("fin_s >= debut_s", name="bornes_ordonnees"),)

    sequence_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("sequence.id", ondelete="CASCADE"), index=True
    )
    langue: Mapped[str] = mapped_column(String(10))
    debut_s: Mapped[float] = mapped_column(Float)
    fin_s: Mapped[float] = mapped_column(Float)
    texte: Mapped[str] = mapped_column(Text)
    a_verifier: Mapped[bool] = mapped_column(
        Boolean, default=True, server_default=text("true")
    )
    relu: Mapped[bool] = mapped_column(
        Boolean, default=False, server_default=text("false")
    )


class AccordPersonne(AvecId, AvecCreation, Base):
    """Accord d'une personne filmée. Une seule personne sans accord rend la séquence invisible."""

    __tablename__ = "accord_personne"
    __table_args__ = (choix("statut", STATUTS_ACCORD),)

    sequence_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("sequence.id", ondelete="CASCADE"), index=True
    )
    description: Mapped[str] = mapped_column(Text)
    statut: Mapped[str] = mapped_column(
        String(20), default="manquant", server_default=text("'manquant'")
    )
    cle_document: Mapped[str | None] = mapped_column(String(500))
