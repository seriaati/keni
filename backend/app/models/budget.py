import uuid
from datetime import datetime

import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import ARRAY
from sqlmodel import Field, SQLModel, text


class Budget(SQLModel, table=True):
    __tablename__: str = "budgets"

    id: uuid.UUID = Field(
        default=None,
        primary_key=True,
        sa_column_kwargs={"server_default": text("gen_random_uuid()")},
    )
    user_id: uuid.UUID = Field(foreign_key="users.id", index=True)
    wallet_id: uuid.UUID | None = Field(default=None, foreign_key="wallets.id", ondelete="SET NULL")
    category_id: uuid.UUID | None = Field(default=None, foreign_key="categories.id")
    # Only applies when category_id is None. No FK on array elements, so deleting a
    # category must remove its id here (see forget_excluded_category).
    excluded_category_ids: list[uuid.UUID] = Field(
        default_factory=list,
        sa_column=sa.Column(ARRAY(sa.Uuid), server_default=text("'{}'"), nullable=False),
    )
    amount: float
    currency: str = Field(max_length=10)
    period: str = Field(max_length=20)
    start_date: datetime = Field(
        default=None,
        sa_column=sa.Column(
            sa.DateTime(timezone=True), server_default=text("NOW()"), nullable=False
        ),
    )
    created_at: datetime = Field(
        default=None,
        sa_column=sa.Column(
            sa.DateTime(timezone=True), server_default=text("NOW()"), nullable=False
        ),
    )
