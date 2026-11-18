"""Demandes de retrait et signalements.

Règle 10 : une demande de retrait `a_decider` rend la séquence invisible tout de suite
(vue `sequences_visibles`) ; l'équipe décide ensuite et chaque décision va au journal.
"""

import uuid
from datetime import datetime

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, String, Text, text
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import AvecCreation, AvecId, Base, choix

DEMANDEURS_RETRAIT = ("personne", "proche", "mandataire")
STATUTS_RETRAIT = ("a_decider", "retiree", "retablie")
STATUTS_SIGNALEMENT = ("ouvert", "traite", "rejete")


class DemandeRetrait(AvecId, AvecCreation, Base):
    __tablename__ = "demande_retrait"
    __table_args__ = (
        choix("qui", DEMANDEURS_RETRAIT),
        choix("statut", STATUTS_RETRAIT),
        CheckConstraint(
            "statut = 'a_decider' OR (decide_par IS NOT NULL AND decide_le IS NOT NULL)",
            name="decision_tracee",
        ),
    )

    sequence_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("sequence.id", ondelete="CASCADE"), index=True
    )
    qui: Mapped[str] = mapped_column(String(20))
    # Moment concerné dans la séquence, tel que décrit par le demandeur.
    moment: Mapped[str | None] = mapped_column(String(100))
    message: Mapped[str] = mapped_column(Text)
    cle_piece_identite: Mapped[str | None] = mapped_column(String(500))
    statut: Mapped[str] = mapped_column(
        String(20), default="a_decider", server_default=text("'a_decider'")
    )
    decide_par: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("utilisateur.id", ondelete="RESTRICT")
    )
    decide_le: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class Signalement(AvecId, AvecCreation, Base):
    __tablename__ = "signalement"
    __table_args__ = (choix("statut", STATUTS_SIGNALEMENT),)

    sequence_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("sequence.id", ondelete="CASCADE"), index=True
    )
    type: Mapped[str] = mapped_column(String(50))
    message: Mapped[str] = mapped_column(Text)
    statut: Mapped[str] = mapped_column(
        String(20), default="ouvert", server_default=text("'ouvert'")
    )
