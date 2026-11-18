"""Messages « Nous écrire » du pied de page, traités par l'équipe Eterna.

Révision : 0005
Précédente : 0004
Créée le : 2026-11-18
"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "0005"
down_revision: str | None = "0004"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "message_contact",
        sa.Column(
            "id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), nullable=False
        ),
        sa.Column("nom", sa.String(length=200), nullable=False),
        sa.Column("email", sa.String(length=320), nullable=False),
        sa.Column("sujet", sa.String(length=20), nullable=False),
        sa.Column("message", sa.Text(), nullable=False),
        sa.Column("utilisateur_id", sa.Uuid(), nullable=True),
        sa.Column(
            "statut",
            sa.String(length=20),
            server_default=sa.text("'nouveau'"),
            nullable=False,
        ),
        sa.Column("traite_par", sa.Uuid(), nullable=True),
        sa.Column("traite_le", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "cree_le",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint(
            "sujet IN ('question', 'archives', 'droits', 'presse', 'autre')",
            name=op.f("ck_message_contact_sujet_valide"),
        ),
        sa.CheckConstraint(
            "statut IN ('nouveau', 'traite')",
            name=op.f("ck_message_contact_statut_valide"),
        ),
        sa.ForeignKeyConstraint(
            ["utilisateur_id"],
            ["utilisateur.id"],
            name=op.f("fk_message_contact_utilisateur_id_utilisateur"),
            ondelete="SET NULL",
        ),
        sa.ForeignKeyConstraint(
            ["traite_par"],
            ["utilisateur.id"],
            name=op.f("fk_message_contact_traite_par_utilisateur"),
            ondelete="SET NULL",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_message_contact")),
    )


def downgrade() -> None:
    op.drop_table("message_contact")
