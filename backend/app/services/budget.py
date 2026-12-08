from __future__ import annotations

from datetime import datetime, time, timedelta
from typing import TYPE_CHECKING

from sqlalchemy import func
from sqlmodel import col, select

from app.models.budget import Budget
from app.models.category import Category
from app.models.transaction import Transaction
from app.models.wallet import Wallet
from app.services.fx import FxUnavailableError, get_rates
from app.services.transaction_group import counted_filter

if TYPE_CHECKING:
    import uuid
    from zoneinfo import ZoneInfo

    from sqlmodel.ext.asyncio.session import AsyncSession

    from app.models.user import User


def period_start(period: str, tz: ZoneInfo) -> datetime:
    """Local midnight in ``tz`` on this Monday (weekly) or the 1st (monthly)."""
    today = datetime.now(tz).date()
    start = today - timedelta(days=today.weekday()) if period == "weekly" else today.replace(day=1)
    return datetime.combine(start, time.min, tzinfo=tz)


def default_currency(user: User, wallet: Wallet | None) -> str | None:
    if wallet is not None:
        return wallet.currency
    return user.global_currency


async def compute_spent(
    budget: Budget, session: AsyncSession, count_sub_transactions: bool, tz: ZoneInfo
) -> float:
    """Expenses in the current period, converted to ``budget.currency`` at latest rates.

    Raises FxUnavailableError when a wallet currency can't be converted.
    """
    query = (
        select(Wallet.currency, func.sum(Transaction.amount))
        .join(Wallet, col(Transaction.wallet_id) == col(Wallet.id))
        .where(
            Wallet.user_id == budget.user_id,
            col(Transaction.date) >= period_start(budget.period, tz),
            Transaction.type == "expense",
            counted_filter(count_sub_transactions),
        )
        .group_by(Wallet.currency)
    )
    if budget.wallet_id is not None:
        query = query.where(Transaction.wallet_id == budget.wallet_id)
    if budget.category_id is not None:
        query = query.where(Transaction.category_id == budget.category_id)
    elif budget.excluded_category_ids:
        query = query.where(col(Transaction.category_id).not_in(budget.excluded_category_ids))

    result = await session.exec(query)
    target = budget.currency.upper()
    rates: dict[str, float] | None = None
    spent = 0.0
    for currency, total in result.all():
        source = currency.upper()
        if source == target:
            spent += total
            continue
        if rates is None:
            rates = await get_rates(target)
        rate = rates.get(source)
        if rate is None:
            msg = f"No exchange rate from {source} to {target}"
            raise FxUnavailableError(msg)
        spent += total / rate
    return round(spent, 2)


async def owns_categories(
    category_ids: list[uuid.UUID], user_id: uuid.UUID, session: AsyncSession
) -> bool:
    if not category_ids:
        return True
    result = await session.exec(
        select(func.count())
        .select_from(Category)
        .where(col(Category.id).in_(category_ids), Category.user_id == user_id)
    )
    return result.one() == len(set(category_ids))


async def forget_excluded_category(
    category_id: uuid.UUID, user_id: uuid.UUID, session: AsyncSession
) -> None:
    """Drop a deleted category from budget exclusions. Caller commits."""
    result = await session.exec(
        select(Budget).where(
            Budget.user_id == user_id, col(Budget.excluded_category_ids).contains([category_id])
        )
    )
    for budget in result.all():
        budget.excluded_category_ids = [c for c in budget.excluded_category_ids if c != category_id]
        session.add(budget)
