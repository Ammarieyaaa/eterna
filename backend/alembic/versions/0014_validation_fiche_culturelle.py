"""Fiche culturelle validée par l'archiveur avant d'être montrée (PX-05).

Deux colonnes : qui a validé, et quand. Les fiches déjà préparées ne sont pas validées :
elles attendent l'archiveur, comme les nouvelles (règles 6 et 9).

Révision : 0014
Précédente : 0013
Créée le : 2026-11-23
"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "0014"
down_revision: str | None = "0013"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "fiche_culturelle", sa.Column("validee_par", sa.Uuid(), nullable=True)
    )
    op.add_column(
        "fiche_culturelle",
        sa.Column("validee_le", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_foreign_key(
        op.f("fk_fiche_culturelle_validee_par_utilisateur"),
        "fiche_culturelle",
        "utilisateur",
        ["validee_par"],
        ["id"],
        ondelete="SET NULL",
    )


def downgrade() -> None:
    op.drop_constraint(
        op.f("fk_fiche_culturelle_validee_par_utilisateur"),
        "fiche_culturelle",
        type_="foreignkey",
    )
    op.drop_column("fiche_culturelle", "validee_le")
    op.drop_column("fiche_culturelle", "validee_par")
