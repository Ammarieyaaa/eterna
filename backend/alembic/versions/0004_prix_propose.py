"""Prix proposé par l'IA, rangé à part sur la séquence (P-05).

Révision : 0004
Précédente : 0003
Créée le : 2026-11-18

La proposition de l'IA (prix, fourchette, raison) ne se mélange pas aux validations
de l'archiveur : c'est lui qui accepte ou change le prix en C9 (règle 8).
"""

from collections.abc import Sequence

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision: str = "0004"
down_revision: str | None = "0003"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "sequence",
        sa.Column(
            "prix_propose", postgresql.JSONB(astext_type=sa.Text()), nullable=True
        ),
    )


def downgrade() -> None:
    op.drop_column("sequence", "prix_propose")
