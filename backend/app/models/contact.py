"""Messages « Nous écrire » (pied de page) : lus et traités par l'équipe Eterna (D1)."""

import uuid
from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, String, Text, text
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import AvecCreation, AvecId, Base, choix

SUJETS_CONTACT = ("question", "archives", "droits", "presse", "autre")
STATUTS_CONTACT = ("nouveau", "traite")


class MessageContact(AvecId, AvecCreation, Base):
    __tablename__ = "message_contact"
    __table_args__ = (choix("sujet", SUJETS_CONTACT), choix("statut", STATUTS_CONTACT))

    nom: Mapped[str] = mapped_column(String(200))
    email: Mapped[str] = mapped_column(String(320))
    sujet: Mapped[str] = mapped_column(String(20))
    message: Mapped[str] = mapped_column(Text)
    # Compte connecté au moment de l'envoi, s'il y en avait un.
    utilisateur_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("utilisateur.id", ondelete="SET NULL")
    )
    statut: Mapped[str] = mapped_column(
        String(20), default="nouveau", server_default=text("'nouveau'")
    )
    traite_par: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("utilisateur.id", ondelete="SET NULL")
    )
    traite_le: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
