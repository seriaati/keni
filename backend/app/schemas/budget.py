import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

PeriodType = Literal["weekly", "monthly"]


class BudgetCreate(BaseModel):
    wallet_id: uuid.UUID | None = None
    category_id: uuid.UUID | None = None
    excluded_category_ids: list[uuid.UUID] = []
    amount: float = Field(gt=0)
    currency: str | None = Field(default=None, min_length=1, max_length=10)
    period: PeriodType


class BudgetUpdate(BaseModel):
    wallet_id: uuid.UUID | None = None
    category_id: uuid.UUID | None = None
    excluded_category_ids: list[uuid.UUID] | None = None
    amount: float | None = Field(default=None, gt=0)
    currency: str | None = Field(default=None, min_length=1, max_length=10)
    period: PeriodType | None = None


class BudgetResponse(BaseModel):
    id: uuid.UUID
    user_id: uuid.UUID
    wallet_id: uuid.UUID | None
    category_id: uuid.UUID | None
    excluded_category_ids: list[uuid.UUID]
    amount: float
    currency: str
    period: str
    start_date: datetime
    created_at: datetime
    spent: float
    remaining: float
    percentage_used: float
    is_over_budget: bool
