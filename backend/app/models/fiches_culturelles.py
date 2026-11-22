"""Fiches culturelles (P-15) : quelques phrases de contexte, chacune sourcée.

- Demandée par un créateur sur une séquence visible (règle 1), préparée par le worker
  avec le modèle local (règle 5) : couche séparée, la séquence n'est jamais modifiée
  (règle 2), marquée « produite par l'IA, non relue par l'archiveur ».
- Règle 7 : chaque phrase de `affirmations` cite une source de `sources` et un passage
  recopié mot pour mot, vérifié avant d'être gardé. Sans phrase valable : `vide`.
- Visible seulement du créateur qui l'a demandée, de l'archiveur de la séquence et de
  l'équipe. L'archiveur peut la retirer (`retiree`) : ensuite, plus aucune fiche n'est
  préparée pour cette séquence.
"""

import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, String, Text, text
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import AvecCreation, AvecId, Base, choix

STATUTS_FICHE = ("en_cours", "prete", "vide", "echec", "retiree")


class FicheCulturelle(AvecId, AvecCreation, Base):
    __tablename__ = "fiche_culturelle"
    __table_args__ = (
        choix("statut", STATUTS_FICHE),
        CheckConstraint(
            "statut <> 'retiree' OR (retiree_par IS NOT NULL AND retiree_le IS NOT NULL)",
            name="retrait_trace",
        ),
    )

    sequence_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("sequence.id", ondelete="CASCADE"), index=True
    )
    demandeur_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("utilisateur.id", ondelete="CASCADE"), index=True
    )
    statut: Mapped[str] = mapped_column(
        String(20), default="en_cours", server_default=text("'en_cours'")
    )
    # [{"texte": ..., "source": "W1", "citation": ...}]
    affirmations: Mapped[list[dict[str, Any]]] = mapped_column(
        JSONB, default=list, server_default=text("'[]'::jsonb")
    )
    # [{"id": "W1", "type": "wikipedia" | "transcription" | "depot", "titre", "url", "debut_s"}]
    sources: Mapped[list[dict[str, Any]]] = mapped_column(
        JSONB, default=list, server_default=text("'[]'::jsonb")
    )
    modele: Mapped[str | None] = mapped_column(String(300))
    # Pourquoi la fiche est vide ou en échec, ou que Wikipédia n'a pas répondu.
    remarque: Mapped[str | None] = mapped_column(Text)
    prete_le: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    retiree_par: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("utilisateur.id", ondelete="SET NULL")
    )
    retiree_le: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
