"""Licence « suspendue » : une demande de retrait suspend les licences en cours (P-11).

Révision : 0003
Précédente : 0002
Créée le : 2026-11-18

Règle 10 : une demande de retrait d'une personne filmée bloque la séquence tout de
suite. Ses licences actives passent « suspendue » (pas « annulée ») : si l'équipe
rétablit la séquence, elles redeviennent actives.
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0003"
down_revision: str | None = "0002"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

AVANT = "statut IN ('en_attente', 'active', 'expiree', 'annulee')"
APRES = "statut IN ('en_attente', 'active', 'suspendue', 'expiree', 'annulee')"


def upgrade() -> None:
    op.drop_constraint(op.f("ck_licence_statut_valide"), "licence", type_="check")
    op.create_check_constraint("statut_valide", "licence", APRES)


def downgrade() -> None:
    op.execute("UPDATE licence SET statut = 'active' WHERE statut = 'suspendue'")
    op.drop_constraint(op.f("ck_licence_statut_valide"), "licence", type_="check")
    op.create_check_constraint("statut_valide", "licence", AVANT)
