from __future__ import annotations

from datetime import UTC, datetime
from typing import TYPE_CHECKING

from sqlalchemy import exists
from sqlalchemy.orm import aliased
from sqlmodel import col, select

from app.models.transaction import Transaction

if TYPE_CHECKING:
    import uuid

    from sqlalchemy import ColumnElement
    from sqlmodel.ext.asyncio.session import AsyncSession


async def has_children(session: AsyncSession, transaction_id: uuid.UUID) -> bool:
    result = await session.exec(
        select(Transaction.id).where(col(Transaction.group_id) == transaction_id).limit(1)
    )
    return result.first() is not None


def counted_filter(count_sub_transactions: bool) -> ColumnElement[bool]:
    """Filter to the transactions that count toward totals, so a group is never counted twice.

    A group parent's amount always equals the sum of its children (see group_contribution), so either the parent
    counts (its children are skipped) or its children count (the parent is skipped).
    Ungrouped transactions always count.
    """
    if not count_sub_transactions:
        return col(Transaction.group_id).is_(None)
    child = aliased(Transaction)
    return ~exists().where(col(child.group_id) == col(Transaction.id))


def group_contribution(amount: float, child_type: str, parent_type: str) -> float:
    """How much a child adds to its parent's amount: an opposite-type child subtracts.

    E.g. an income parent (net tip) = income child (gross) - expense child (fee).
    """
    return amount if child_type == parent_type else -amount


async def adjust_group_parent_amount(
    session: AsyncSession, group_id: uuid.UUID | None, delta: float, child_type: str
) -> None:
    """Shift a group parent's amount by a child's change so it stays the sum of its children."""
    if group_id is None or delta == 0:
        return
    result = await session.exec(select(Transaction).where(Transaction.id == group_id))
    parent = result.first()
    if parent is None:
        return
    parent.amount += group_contribution(delta, child_type, parent.type)
    parent.updated_at = datetime.now(UTC)
    session.add(parent)


async def flip_children(session: AsyncSession, parent_id: uuid.UUID) -> None:
    """Keep the parent's amount equal to its children after the parent's type is swapped.

    Each child's contribution must flip sign: swap its type, or for a negative amount
    negate the amount instead, since swapping would make a negative income.
    """
    result = await session.exec(select(Transaction).where(col(Transaction.group_id) == parent_id))
    now = datetime.now(UTC)
    for child in result.all():
        if child.amount < 0:
            child.amount = -child.amount
        else:
            child.type = "income" if child.type == "expense" else "expense"
        child.updated_at = now
        session.add(child)
