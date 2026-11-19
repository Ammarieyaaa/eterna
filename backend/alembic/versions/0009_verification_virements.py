"""Vérification des archiveurs (D3) et virements de leur part (D5).

Révision : 0009
Précédente : 0008
Créée le : 2026-11-18

Les comptes archiveurs qui existent déjà sont considérés comme vérifiés ; les nouveaux
comptes créés par l'inscription commencent « à vérifier ».
"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "0009"
down_revision: str | None = "0008"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "utilisateur",
        sa.Column(
            "statut_verification",
            sa.String(length=20),
            server_default=sa.text("'verifie'"),
            nullable=False,
        ),
    )
    op.add_column(
        "utilisateur",
        sa.Column("cle_document_verification", sa.String(length=500), nullable=True),
    )
    op.add_column(
        "utilisateur",
        sa.Column("motif_verification", sa.String(length=500), nullable=True),
    )
    op.add_column("utilisateur", sa.Column("verifie_par", sa.Uuid(), nullable=True))
    op.add_column(
        "utilisateur",
        sa.Column("verifie_le", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_foreign_key(
        op.f("fk_utilisateur_verifie_par_utilisateur"),
        "utilisateur",
        "utilisateur",
        ["verifie_par"],
        ["id"],
        ondelete="SET NULL",
    )
    op.create_check_constraint(
        "statut_verification_valide",
        "utilisateur",
        "statut_verification IN ('a_verifier', 'verifie', 'refuse')",
    )
    op.create_table(
        "virement",
        sa.Column(
            "id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), nullable=False
        ),
        sa.Column("archiveur_id", sa.Uuid(), nullable=False),
        sa.Column("periode", sa.String(length=7), nullable=False),
        sa.Column("licences", sa.Integer(), nullable=False),
        sa.Column("montant_millimes", sa.BigInteger(), nullable=False),
        sa.Column("rib_fin", sa.String(length=4), nullable=True),
        sa.Column(
            "simule", sa.Boolean(), server_default=sa.text("true"), nullable=False
        ),
        sa.Column("lance_par", sa.Uuid(), nullable=False),
        sa.Column(
            "cree_le",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint(
            "montant_millimes >= 0", name=op.f("ck_virement_montant_positif")
        ),
        sa.ForeignKeyConstraint(
            ["archiveur_id"],
            ["utilisateur.id"],
            name=op.f("fk_virement_archiveur_id_utilisateur"),
            ondelete="RESTRICT",
        ),
        sa.ForeignKeyConstraint(
            ["lance_par"],
            ["utilisateur.id"],
            name=op.f("fk_virement_lance_par_utilisateur"),
            ondelete="RESTRICT",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_virement")),
        sa.UniqueConstraint(
            "archiveur_id", "periode", name=op.f("uq_virement_archiveur_id_periode")
        ),
    )
    op.create_index(op.f("ix_virement_archiveur_id"), "virement", ["archiveur_id"])


def downgrade() -> None:
    op.drop_index(op.f("ix_virement_archiveur_id"), table_name="virement")
    op.drop_table("virement")
    op.drop_constraint(
        op.f("ck_utilisateur_statut_verification_valide"), "utilisateur", type_="check"
    )
    op.drop_constraint(
        op.f("fk_utilisateur_verifie_par_utilisateur"),
        "utilisateur",
        type_="foreignkey",
    )
    for colonne in (
        "verifie_le",
        "verifie_par",
        "motif_verification",
        "cle_document_verification",
        "statut_verification",
    ):
        op.drop_column("utilisateur", colonne)
