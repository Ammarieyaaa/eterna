"""Comptes : utilisateurs et sessions."""

import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import DateTime, ForeignKey, String, text
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import AvecCreation, AvecId, Base, choix

ROLES = ("createur", "archiveur", "admin")


FREQUENCES_VIREMENT = ("mensuel", "trimestriel")
STATUTS_VERIFICATION = ("a_verifier", "verifie", "refuse")


class Utilisateur(AvecId, AvecCreation, Base):
    __tablename__ = "utilisateur"
    __table_args__ = (
        choix("role", ROLES),
        choix("frequence_virement", FREQUENCES_VIREMENT),
        choix("statut_verification", STATUTS_VERIFICATION),
    )

    email: Mapped[str] = mapped_column(String(320), unique=True)
    nom: Mapped[str] = mapped_column(String(200))
    role: Mapped[str] = mapped_column(String(20))
    organisation: Mapped[str | None] = mapped_column(String(200))
    telephone: Mapped[str | None] = mapped_column(String(30))
    # Haché avec Argon2 (ticket S-02). Jamais le mot de passe en clair.
    mot_de_passe_hash: Mapped[str] = mapped_column(String(255))
    # Archiveur (C13) : compte bancaire des virements (RIB ou IBAN tunisien, jamais
    # renvoyé en entier par l'API) et fréquence des virements.
    rib: Mapped[str | None] = mapped_column(String(34))
    frequence_virement: Mapped[str] = mapped_column(
        String(20), default="mensuel", server_default=text("'mensuel'")
    )
    # Vérification d'un archiveur par l'équipe (D3) : rien n'est publié avant.
    # Les comptes créés par l'inscription commencent « a_verifier » (route d'inscription).
    statut_verification: Mapped[str] = mapped_column(
        String(20), default="verifie", server_default=text("'verifie'")
    )
    cle_document_verification: Mapped[str | None] = mapped_column(String(500))
    motif_verification: Mapped[str | None] = mapped_column(String(500))
    verifie_par: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("utilisateur.id", ondelete="SET NULL")
    )
    verifie_le: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    # Préférences de l'écran Paramètres (B10, C13) : notifications par e-mail.
    preferences: Mapped[dict[str, Any]] = mapped_column(
        JSONB, default=dict, server_default=text("'{}'::jsonb")
    )


class Session(AvecId, AvecCreation, Base):
    """Session de connexion. Seule l'empreinte du jeton est stockée."""

    __tablename__ = "session"

    jeton_hash: Mapped[str] = mapped_column(String(128), unique=True)
    utilisateur_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("utilisateur.id", ondelete="CASCADE"), index=True
    )
    expire_le: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    # Équipe Eterna (A4) : moment où le code de sécurité a été validé pour cette session.
    # Tant qu'il est vide, une session admin ne donne accès à aucune route.
    code_valide_le: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class JetonReinitialisation(AvecId, AvecCreation, Base):
    """Lien « Mot de passe oublié » : usage unique, 30 minutes. Seule l'empreinte est stockée."""

    __tablename__ = "jeton_reinitialisation"

    jeton_hash: Mapped[str] = mapped_column(String(128), unique=True)
    utilisateur_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("utilisateur.id", ondelete="CASCADE"), index=True
    )
    expire_le: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    utilise_le: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
