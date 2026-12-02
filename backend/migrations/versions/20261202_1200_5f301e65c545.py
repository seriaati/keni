"""add excluded_category_ids to budgets

Revision ID: 5f301e65c545
Revises: ef9733fe48c2
Create Date: 2026-12-02 12:00:00.000000

"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql


# revision identifiers, used by Alembic.
revision: str = "5f301e65c545"
down_revision: Union[str, Sequence[str], None] = "ef9733fe48c2"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column(
        "budgets",
        sa.Column(
            "excluded_category_ids",
            postgresql.ARRAY(sa.Uuid()),
            server_default=sa.text("'{}'"),
            nullable=False,
        ),
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_column("budgets", "excluded_category_ids")
