from __future__ import annotations

import uuid
from typing import Annotated
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Depends, HTTPException, status
from sqlmodel import select
from sqlmodel.ext.asyncio.session import AsyncSession

from app.dependencies import get_current_user, get_db, get_timezone
from app.models.budget import Budget
from app.models.category import Category
from app.models.user import User
from app.models.wallet import Wallet
from app.schemas.budget import BudgetCreate, BudgetResponse, BudgetUpdate
from app.services.budget import compute_spent, default_currency, owns_categories
from app.services.fx import FxUnavailableError

router = APIRouter(prefix="/api/budgets", tags=["budgets"])

DbDep = Annotated[AsyncSession, Depends(get_db)]
CurrentUser = Annotated[User, Depends(get_current_user)]
UserTz = Annotated[ZoneInfo, Depends(get_timezone)]


async def _get_budget_or_404(
    budget_id: uuid.UUID, user_id: uuid.UUID, session: AsyncSession
) -> Budget:
    result = await session.exec(
        select(Budget).where(Budget.id == budget_id, Budget.user_id == user_id)
    )
    budget = result.first()
    if not budget:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Budget not found")
    return budget


async def _validate_wallet(
    wallet_id: uuid.UUID, user_id: uuid.UUID, session: AsyncSession
) -> Wallet:
    result = await session.exec(
        select(Wallet).where(Wallet.id == wallet_id, Wallet.user_id == user_id)
    )
    wallet = result.first()
    if not wallet:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Wallet not found")
    return wallet


async def _validate_category(
    category_id: uuid.UUID, user_id: uuid.UUID, session: AsyncSession
) -> None:
    result = await session.exec(
        select(Category).where(Category.id == category_id, Category.user_id == user_id)
    )
    if not result.first():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Category not found")


async def _validate_excluded_categories(
    category_ids: list[uuid.UUID], user_id: uuid.UUID, session: AsyncSession
) -> None:
    if not await owns_categories(category_ids, user_id, session):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Category not found")


async def _to_response(
    budget: Budget, session: AsyncSession, count_sub_transactions: bool, tz: ZoneInfo
) -> BudgetResponse:
    try:
        spent = await compute_spent(budget, session, count_sub_transactions, tz)
    except FxUnavailableError as e:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(e)) from e
    remaining = budget.amount - spent
    percentage_used = (spent / budget.amount * 100) if budget.amount > 0 else 0.0
    return BudgetResponse(
        id=budget.id,
        user_id=budget.user_id,
        wallet_id=budget.wallet_id,
        category_id=budget.category_id,
        excluded_category_ids=budget.excluded_category_ids,
        amount=budget.amount,
        currency=budget.currency,
        period=budget.period,
        start_date=budget.start_date,
        created_at=budget.created_at,
        spent=spent,
        remaining=remaining,
        percentage_used=round(percentage_used, 2),
        is_over_budget=spent > budget.amount,
    )


@router.post("", status_code=status.HTTP_201_CREATED)
async def create_budget(
    body: BudgetCreate, current_user: CurrentUser, session: DbDep, tz: UserTz
) -> BudgetResponse:
    wallet = None
    if body.wallet_id is not None:
        wallet = await _validate_wallet(body.wallet_id, current_user.id, session)
    if body.category_id is not None:
        await _validate_category(body.category_id, current_user.id, session)
    excluded = [] if body.category_id is not None else body.excluded_category_ids
    await _validate_excluded_categories(excluded, current_user.id, session)

    currency = body.currency or default_currency(current_user, wallet)
    if not currency:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="currency is required"
        )

    budget = Budget(
        user_id=current_user.id,
        wallet_id=body.wallet_id,
        category_id=body.category_id,
        excluded_category_ids=excluded,
        amount=body.amount,
        currency=currency.upper(),
        period=body.period,
    )
    session.add(budget)
    await session.commit()
    await session.refresh(budget)
    return await _to_response(budget, session, current_user.count_sub_transactions, tz)


@router.get("")
async def list_budgets(
    current_user: CurrentUser, session: DbDep, tz: UserTz
) -> list[BudgetResponse]:
    result = await session.exec(select(Budget).where(Budget.user_id == current_user.id))
    budgets = result.all()
    return [
        await _to_response(b, session, current_user.count_sub_transactions, tz) for b in budgets
    ]


@router.patch("/{budget_id}")
async def update_budget(
    budget_id: uuid.UUID, body: BudgetUpdate, current_user: CurrentUser, session: DbDep, tz: UserTz
) -> BudgetResponse:
    budget = await _get_budget_or_404(budget_id, current_user.id, session)

    if "wallet_id" in body.model_fields_set:
        if body.wallet_id is not None:
            await _validate_wallet(body.wallet_id, current_user.id, session)
        budget.wallet_id = body.wallet_id
    if "category_id" in body.model_fields_set:
        if body.category_id is not None:
            await _validate_category(body.category_id, current_user.id, session)
        budget.category_id = body.category_id
    if body.excluded_category_ids is not None:
        await _validate_excluded_categories(body.excluded_category_ids, current_user.id, session)
        budget.excluded_category_ids = body.excluded_category_ids
    if budget.category_id is not None:
        budget.excluded_category_ids = []
    if body.amount is not None:
        budget.amount = body.amount
    if body.currency is not None:
        budget.currency = body.currency.upper()
    if body.period is not None:
        budget.period = body.period

    session.add(budget)
    await session.commit()
    await session.refresh(budget)
    return await _to_response(budget, session, current_user.count_sub_transactions, tz)


@router.delete("/{budget_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_budget(budget_id: uuid.UUID, current_user: CurrentUser, session: DbDep) -> None:
    budget = await _get_budget_or_404(budget_id, current_user.id, session)
    await session.delete(budget)
    await session.commit()
