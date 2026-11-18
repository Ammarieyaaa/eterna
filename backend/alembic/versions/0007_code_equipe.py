"""Code de sécurité de l'équipe Eterna (A4) : second facteur porté par la session.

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
    # Les sessions admin déjà ouvertes restent sans code : il faudra l'entrer.
    op.add_column(
        "session",
        sa.Column("code_valide_le", sa.DateTime(timezone=True), nullable=True),
    )


def downgrade() -> None:
    op.drop_column("session", "code_valide_le")
