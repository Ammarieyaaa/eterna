"""Attestations signées par l'archiveur (règle 9 : rien n'est publié sans signature)."""

import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import DateTime, ForeignKey, String, Text, text
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import AvecId, Base, maintenant_utc


class Attestation(AvecId, Base):
    __tablename__ = "attestation"

    archive_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("archive.id", ondelete="RESTRICT"), index=True
    )
    signataire_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("utilisateur.id", ondelete="RESTRICT"), index=True
    )
    nom_complet: Mapped[str] = mapped_column(String(200))
    texte_engagement: Mapped[str] = mapped_column(Text)
    # Ce que l'archiveur a validé au moment de signer (séquences, prix, accords…).
    recapitulatif: Mapped[dict[str, Any]] = mapped_column(JSONB)
    empreinte_sha256: Mapped[str] = mapped_column(String(64))
    signe_le: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=maintenant_utc, server_default=text("now()")
    )
