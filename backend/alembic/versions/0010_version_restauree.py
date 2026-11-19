"""Version restaurée d'une archive (FFmpeg), rangée à part de l'original (règle 2).

Révision : 0010
Précédente : 0009
Créée le : 2026-11-19
"""

from collections.abc import Sequence

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision: str = "0010"
down_revision: str | None = "0009"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "archive", sa.Column("cle_restauree", sa.String(length=500), nullable=True)
    )
    op.add_column(
        "archive",
        sa.Column(
            "traitements_restauration",
            postgresql.JSONB(astext_type=sa.Text()),
            nullable=True,
        ),
    )


def downgrade() -> None:
    op.drop_column("archive", "traitements_restauration")
    op.drop_column("archive", "cle_restauree")
