"""Licence éducation valable un an : date de fin des licences déjà accordées.

Jusqu'ici, une licence éducation n'avait pas de fin (`fin` vide). Désormais elle vaut
un an à partir de son début, et se renouvelle par une nouvelle demande. Les licences
éducation existantes reçoivent la même règle : fin = début + 365 jours. Les autres
usages ont déjà une fin et ne changent pas.

Révision : 0011
Précédente : 0010
Créée le : 2026-11-20
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0011"
down_revision: str | None = "0010"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.execute(
        """
        UPDATE licence
        SET fin = debut + INTERVAL '365 days'
        WHERE usage = 'education' AND fin IS NULL
        """
    )


def downgrade() -> None:
    # On ne sait plus quelles licences n'avaient pas de fin : on retire la fin de toutes
    # les licences éducation d'exactement un an, ce qui rend l'état d'avant.
    op.execute(
        """
        UPDATE licence
        SET fin = NULL
        WHERE usage = 'education' AND fin = debut + INTERVAL '365 days'
        """
    )
