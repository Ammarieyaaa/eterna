"""Licence éducation gratuite : un choix de l'archiveur au dépôt.

Jusqu'ici, toute séquence publiée s'obtenait gratuitement pour l'éducation, sur
justificatif. L'archiveur peut désormais refuser au dépôt. Les archives déjà déposées
gardent la règle d'avant : éducation autorisée.

Révision : 0013
Précédente : 0012
Créée le : 2026-11-23
"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "0013"
down_revision: str | None = "0012"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "archive",
        sa.Column(
            "education_gratuite",
            sa.Boolean(),
            nullable=False,
            server_default=sa.text("true"),
        ),
    )


def downgrade() -> None:
    op.drop_column("archive", "education_gratuite")
