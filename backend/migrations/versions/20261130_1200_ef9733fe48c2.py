"""opposite-type group children subtract from the parent

Revision ID: ef9733fe48c2
Revises: 0d08234ee914
Create Date: 2026-11-30 12:00:00.000000

"""

from typing import Sequence, Union

from alembic import op


# revision identifiers, used by Alembic.
revision: str = "ef9733fe48c2"
down_revision: Union[str, Sequence[str], None] = "0d08234ee914"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    # A parent used to equal the raw sum of its children; now an opposite-type child
    # subtracts. Rewrite each opposite-type child so it adds the same as before:
    # take the parent's type, or for a negative amount (e.g. a fee stored as expense
    # -0.52 under an income parent) keep the type and negate the amount.
    op.execute(
        """
        UPDATE transactions c SET
            type = CASE WHEN c.amount >= 0 THEN p.type ELSE c.type END,
            amount = CASE WHEN c.amount < 0 THEN -c.amount ELSE c.amount END
        FROM transactions p
        WHERE c.group_id = p.id AND c.type <> p.type
        """
    )


def downgrade() -> None:
    """Downgrade schema."""
    # Irreversible: migrated rows can't be told apart from rows entered the new way.
