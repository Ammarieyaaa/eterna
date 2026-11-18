"""Base commune des modèles : identifiants UUID, dates en UTC, conventions de nommage.

Ce module ne crée aucune connexion : le worker peut importer les modèles
sans ouvrir de session (la connexion est dans `app.core.db`).
"""

import uuid
from datetime import UTC, datetime

from sqlalchemy import CheckConstraint, DateTime, MetaData, Uuid, text
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column

# Noms de contraintes stables : la migration et les modèles produisent les mêmes.
CONVENTION_NOMMAGE = {
    "ix": "ix_%(column_0_label)s",
    "uq": "uq_%(table_name)s_%(column_0_N_name)s",
    "ck": "ck_%(table_name)s_%(constraint_name)s",
    "fk": "fk_%(table_name)s_%(column_0_name)s_%(referred_table_name)s",
    "pk": "pk_%(table_name)s",
}


class Base(DeclarativeBase):
    metadata = MetaData(naming_convention=CONVENTION_NOMMAGE)


def maintenant_utc() -> datetime:
    """Date et heure courantes, toujours en UTC."""
    return datetime.now(UTC)


def choix(colonne: str, valeurs: tuple[str, ...]) -> CheckConstraint:
    """Contrainte qui limite une colonne texte à une liste de valeurs."""
    liste = ", ".join(f"'{v}'" for v in valeurs)
    return CheckConstraint(f"{colonne} IN ({liste})", name=f"{colonne}_valide")


class AvecId:
    """Identifiant UUID, généré par Python ou par PostgreSQL."""

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid,
        primary_key=True,
        default=uuid.uuid4,
        sort_order=-10,
        server_default=text("gen_random_uuid()"),
    )


class AvecCreation:
    """Date de création en UTC."""

    cree_le: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=maintenant_utc,
        server_default=text("now()"),
    )
