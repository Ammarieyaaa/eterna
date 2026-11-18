"""Segments rattachés à l'archive : la transcription précède le découpage.

Révision : 0002
Précédente : 0001
Créée le : 2026-11-18

La transcription (P-02) écrit les segments avant que le découpage (P-03) crée les
séquences. Un segment appartient donc toujours à une archive, et à une séquence
seulement après le découpage.
"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "0002"
down_revision: str | None = "0001"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column("segment", sa.Column("archive_id", sa.Uuid(), nullable=True))
    # Segments déjà découpés : l'archive est celle de leur séquence.
    op.execute(
        "UPDATE segment SET archive_id = s.archive_id "
        "FROM sequence AS s WHERE segment.sequence_id = s.id"
    )
    op.alter_column("segment", "archive_id", nullable=False)
    op.create_foreign_key(
        op.f("fk_segment_archive_id_archive"),
        "segment",
        "archive",
        ["archive_id"],
        ["id"],
        ondelete="CASCADE",
    )
    op.create_index(
        op.f("ix_segment_archive_id"), "segment", ["archive_id"], unique=False
    )
    op.alter_column("segment", "sequence_id", nullable=True)


def downgrade() -> None:
    # Un segment sans séquence n'a pas de place dans le schéma 0001.
    op.execute("DELETE FROM segment WHERE sequence_id IS NULL")
    op.alter_column("segment", "sequence_id", nullable=False)
    op.drop_index(op.f("ix_segment_archive_id"), table_name="segment")
    op.drop_constraint(
        op.f("fk_segment_archive_id_archive"), "segment", type_="foreignkey"
    )
    op.drop_column("segment", "archive_id")
