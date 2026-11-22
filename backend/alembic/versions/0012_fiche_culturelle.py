"""Fiches culturelles sourcées, demandées par un créateur (P-15).

Révision : 0012
Précédente : 0011
Créée le : 2026-11-22
"""

from collections.abc import Sequence

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision: str = "0012"
down_revision: str | None = "0011"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "fiche_culturelle",
        sa.Column(
            "id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), nullable=False
        ),
        sa.Column("sequence_id", sa.Uuid(), nullable=False),
        sa.Column("demandeur_id", sa.Uuid(), nullable=False),
        sa.Column(
            "statut",
            sa.String(length=20),
            server_default=sa.text("'en_cours'"),
            nullable=False,
        ),
        sa.Column(
            "affirmations",
            postgresql.JSONB(astext_type=sa.Text()),
            server_default=sa.text("'[]'::jsonb"),
            nullable=False,
        ),
        sa.Column(
            "sources",
            postgresql.JSONB(astext_type=sa.Text()),
            server_default=sa.text("'[]'::jsonb"),
            nullable=False,
        ),
        sa.Column("modele", sa.String(length=300), nullable=True),
        sa.Column("remarque", sa.Text(), nullable=True),
        sa.Column("prete_le", sa.DateTime(timezone=True), nullable=True),
        sa.Column("retiree_par", sa.Uuid(), nullable=True),
        sa.Column("retiree_le", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "cree_le",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint(
            "statut IN ('en_cours', 'prete', 'vide', 'echec', 'retiree')",
            name=op.f("ck_fiche_culturelle_statut_valide"),
        ),
        sa.CheckConstraint(
            "statut <> 'retiree' OR (retiree_par IS NOT NULL AND retiree_le IS NOT NULL)",
            name=op.f("ck_fiche_culturelle_retrait_trace"),
        ),
        sa.ForeignKeyConstraint(
            ["sequence_id"],
            ["sequence.id"],
            name=op.f("fk_fiche_culturelle_sequence_id_sequence"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["demandeur_id"],
            ["utilisateur.id"],
            name=op.f("fk_fiche_culturelle_demandeur_id_utilisateur"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["retiree_par"],
            ["utilisateur.id"],
            name=op.f("fk_fiche_culturelle_retiree_par_utilisateur"),
            ondelete="SET NULL",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_fiche_culturelle")),
    )
    op.create_index(
        op.f("ix_fiche_culturelle_sequence_id"), "fiche_culturelle", ["sequence_id"]
    )
    op.create_index(
        op.f("ix_fiche_culturelle_demandeur_id"), "fiche_culturelle", ["demandeur_id"]
    )


def downgrade() -> None:
    op.drop_index(op.f("ix_fiche_culturelle_demandeur_id"), "fiche_culturelle")
    op.drop_index(op.f("ix_fiche_culturelle_sequence_id"), "fiche_culturelle")
    op.drop_table("fiche_culturelle")
