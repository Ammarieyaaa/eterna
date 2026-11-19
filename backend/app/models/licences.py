"""Licences, paiements, demandes éducation, favoris et factures.

Tous les montants sont en millimes (entiers) : 90 DT = 90000. Jamais de réel pour l'argent.
Les licences et factures sont des pièces comptables : on ne les supprime pas en cascade.
"""

import uuid
from datetime import datetime

from sqlalchemy import (
    BigInteger,
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import AvecCreation, AvecId, Base, choix

USAGES = ("documentaire", "education", "reseaux")
STATUTS_LICENCE = ("en_attente", "active", "suspendue", "expiree", "annulee")
DECISIONS_EDUCATION = ("en_attente", "acceptee", "refusee")


class Licence(AvecId, AvecCreation, Base):
    __tablename__ = "licence"
    __table_args__ = (
        CheckConstraint("numero ~ '^ETR-[0-9]{4}-[0-9]{5}$'", name="numero_format"),
        choix("usage", USAGES),
        choix("statut", STATUTS_LICENCE),
        CheckConstraint(
            "prix_millimes >= 0 AND part_archiveur_millimes >= 0 AND part_eterna_millimes >= 0",
            name="montants_positifs",
        ),
        # Règle 11 : la commission est transparente, les deux parts font le prix.
        CheckConstraint(
            "part_archiveur_millimes + part_eterna_millimes = prix_millimes",
            name="parts_egales_prix",
        ),
        CheckConstraint("fin IS NULL OR fin > debut", name="periode_ordonnee"),
    )

    # Format ETR-AAAA-NNNNN, par exemple ETR-2026-00042.
    numero: Mapped[str] = mapped_column(String(14), unique=True)
    sequence_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("sequence.id", ondelete="RESTRICT"), index=True
    )
    createur_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("utilisateur.id", ondelete="RESTRICT"), index=True
    )
    usage: Mapped[str] = mapped_column(String(20))
    statut: Mapped[str] = mapped_column(
        String(20), default="en_attente", server_default=text("'en_attente'")
    )
    prix_millimes: Mapped[int] = mapped_column(BigInteger)
    part_archiveur_millimes: Mapped[int] = mapped_column(BigInteger)
    part_eterna_millimes: Mapped[int] = mapped_column(BigInteger)
    debut: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    fin: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    territoire: Mapped[str] = mapped_column(
        String(100), default="monde", server_default=text("'monde'")
    )


class Paiement(AvecId, AvecCreation, Base):
    __tablename__ = "paiement"
    __table_args__ = (CheckConstraint("montant_millimes >= 0", name="montant_positif"),)

    licence_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("licence.id", ondelete="RESTRICT"), index=True
    )
    moyen: Mapped[str] = mapped_column(String(30))
    montant_millimes: Mapped[int] = mapped_column(BigInteger)
    # Pour la démonstration, aucun paiement réel n'est effectué.
    simule: Mapped[bool] = mapped_column(
        Boolean, default=True, server_default=text("true")
    )


class DemandeEducation(AvecId, AvecCreation, Base):
    """Demande de licence éducation gratuite, sur justificatif."""

    __tablename__ = "demande_education"
    __table_args__ = (
        choix("decision", DECISIONS_EDUCATION),
        CheckConstraint(
            "decision <> 'refusee' OR motif_refus IS NOT NULL", name="refus_motive"
        ),
    )

    createur_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("utilisateur.id", ondelete="RESTRICT"), index=True
    )
    sequence_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("sequence.id", ondelete="RESTRICT"), index=True
    )
    etablissement: Mapped[str] = mapped_column(String(300))
    statut_personne: Mapped[str] = mapped_column(String(50))
    projet: Mapped[str] = mapped_column(Text)
    cle_justificatif: Mapped[str | None] = mapped_column(String(500))
    decision: Mapped[str] = mapped_column(
        String(20), default="en_attente", server_default=text("'en_attente'")
    )
    motif_refus: Mapped[str | None] = mapped_column(Text)
    decide_par: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("utilisateur.id", ondelete="RESTRICT")
    )
    decide_le: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class Favori(AvecId, AvecCreation, Base):
    __tablename__ = "favori"
    __table_args__ = (UniqueConstraint("utilisateur_id", "sequence_id"),)

    utilisateur_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("utilisateur.id", ondelete="CASCADE"), index=True
    )
    sequence_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("sequence.id", ondelete="CASCADE"), index=True
    )


class Facture(AvecId, Base):
    __tablename__ = "facture"
    __table_args__ = (CheckConstraint("montant_millimes >= 0", name="montant_positif"),)

    numero: Mapped[str] = mapped_column(String(30), unique=True)
    licence_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("licence.id", ondelete="RESTRICT"), index=True
    )
    paiement_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("paiement.id", ondelete="RESTRICT")
    )
    montant_millimes: Mapped[int] = mapped_column(BigInteger)
    cle_document: Mapped[str | None] = mapped_column(String(500))
    emise_le: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=text("now()")
    )


class Virement(AvecId, AvecCreation, Base):
    """Virement de la part d'un archiveur (70 %) pour une période (D5). Simulé en démo."""

    __tablename__ = "virement"
    __table_args__ = (
        CheckConstraint("montant_millimes >= 0", name="montant_positif"),
        UniqueConstraint("archiveur_id", "periode"),
    )

    archiveur_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("utilisateur.id", ondelete="RESTRICT"), index=True
    )
    # « 2026-11 » : licences vendues ce mois-là.
    periode: Mapped[str] = mapped_column(String(7))
    licences: Mapped[int] = mapped_column(Integer)
    montant_millimes: Mapped[int] = mapped_column(BigInteger)
    rib_fin: Mapped[str | None] = mapped_column(String(4))
    simule: Mapped[bool] = mapped_column(
        Boolean, default=True, server_default=text("true")
    )
    lance_par: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("utilisateur.id", ondelete="RESTRICT")
    )
