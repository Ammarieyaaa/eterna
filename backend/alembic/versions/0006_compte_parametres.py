"""Paramètres du compte : préférences et « Mot de passe oublié » (B10, A1).

Révision : 0006
Précédente : 0005
Créée le : 2026-11-18
"""

from collections.abc import Sequence

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision: str = "0006"
down_revision: str | None = "0005"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "utilisateur",
        sa.Column(
            "preferences",
            postgresql.JSONB(astext_type=sa.Text()),
            server_default=sa.text("'{}'::jsonb"),
            nullable=False,
        ),
    )
    op.create_table(
        "jeton_reinitialisation",
        sa.Column(
            "id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), nullable=False
        ),
        sa.Column("jeton_hash", sa.String(length=128), nullable=False),
        sa.Column("utilisateur_id", sa.Uuid(), nullable=False),
        sa.Column("expire_le", sa.DateTime(timezone=True), nullable=False),
        sa.Column("utilise_le", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "cree_le",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(
            ["utilisateur_id"],
            ["utilisateur.id"],
            name=op.f("fk_jeton_reinitialisation_utilisateur_id_utilisateur"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_jeton_reinitialisation")),
        sa.UniqueConstraint(
            "jeton_hash", name=op.f("uq_jeton_reinitialisation_jeton_hash")
        ),
    )
    op.create_index(
        op.f("ix_jeton_reinitialisation_utilisateur_id"),
        "jeton_reinitialisation",
        ["utilisateur_id"],
    )


def downgrade() -> None:
    op.drop_index(
        op.f("ix_jeton_reinitialisation_utilisateur_id"),
        table_name="jeton_reinitialisation",
    )
    op.drop_table("jeton_reinitialisation")
    op.drop_column("utilisateur", "preferences")
