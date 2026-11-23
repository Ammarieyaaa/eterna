"""Fiches culturelles (P-15) : quelques phrases de contexte, chacune sourcée.

- Demandée par un créateur sur une séquence visible (règle 1), préparée par le worker
  avec un glossaire local (règle 5) : couche séparée, la séquence n'est jamais modifiée
  (règle 2), marquée « non relue par l'archiveur ».
- Règle 7 : chaque repère de `affirmations` est une phrase recopiée d'une source de
  `sources`, avec le passage où le sujet est cité. Aucun repère : `vide`.
- PX-05, règles 6 et 9 : une fiche prête n'est montrée au créateur qu'après validation
  par l'archiveur (`validee_par`, `validee_le`), qui peut d'abord en écarter des repères.
  Avant, le créateur voit seulement qu'elle attend la validation.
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
    # [{"texte": ..., "source": "W1", "citation": ..., "debut_s": ...}]
    affirmations: Mapped[list[dict[str, Any]]] = mapped_column(
        JSONB, default=list, server_default=text("'[]'::jsonb")
    )
    # [{"id": "W1", "type": "wikipedia", "titre", "url", "licence"}]
    sources: Mapped[list[dict[str, Any]]] = mapped_column(
        JSONB, default=list, server_default=text("'[]'::jsonb")
    )
    modele: Mapped[str | None] = mapped_column(String(300))
    # Pourquoi la fiche est vide ou en échec.
    remarque: Mapped[str | None] = mapped_column(Text)
    prete_le: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    # PX-05 : relue et validée par l'archiveur de la séquence (ou l'équipe).
    validee_par: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("utilisateur.id", ondelete="SET NULL")
    )
    validee_le: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    retiree_par: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("utilisateur.id", ondelete="SET NULL")
    )
    retiree_le: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
