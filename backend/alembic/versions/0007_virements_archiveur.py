"""Virements de l'archiveur (C13) : compte bancaire et fréquence.

Révision : 0007
Précédente : 0006
Créée le : 2026-11-18
"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "0007"
down_revision: str | None = "0006"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column("utilisateur", sa.Column("rib", sa.String(length=34), nullable=True))
    op.add_column(
        "utilisateur",
        sa.Column(
            "frequence_virement",
            sa.String(length=20),
            server_default=sa.text("'mensuel'"),
            nullable=False,
        ),
    )
    op.create_check_constraint(
        "frequence_virement_valide",
        "utilisateur",
        "frequence_virement IN ('mensuel', 'trimestriel')",
    )


def downgrade() -> None:
    op.drop_constraint(
        op.f("ck_utilisateur_frequence_virement_valide"), "utilisateur", type_="check"
    )
    op.drop_column("utilisateur", "frequence_virement")
    op.drop_column("utilisateur", "rib")
