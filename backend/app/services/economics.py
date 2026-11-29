from __future__ import annotations

from datetime import timedelta

from sqlalchemy import distinct, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.utils import ensure_aware, utcnow
from app.models import (
    Expense,
    Order,
    OrderItem,
    OrderStatus,
    Product,
    Subscription,
    UsageEvent,
)
from app.schemas import EconomicsOut, EconomyDayOut, PlanEconomicsOut

FREE_PLAN = "Бесплатный доступ"
PAID_STATUSES = (OrderStatus.PAID.value, OrderStatus.FULFILLED.value)


def _margin_bp(margin: int, revenue: int) -> int:
    if revenue <= 0:
        return 0
    return int(round(margin * 10000 / revenue))


async def report(session: AsyncSession, days: int) -> EconomicsOut:
    """Aggregate revenue, AI spend and Neuron consumption for one window."""
    now = utcnow()
    since = now - timedelta(days=days)
    since_date = since.date()

    revenue = int(
        await session.scalar(
            select(func.coalesce(func.sum(Order.total_minor), 0)).where(
                Order.status.in_(PAID_STATUSES), Order.paid_at >= since
            )
        )
        or 0
    )
    refunds = int(
        await session.scalar(
            select(func.coalesce(func.sum(Order.total_minor), 0)).where(
                Order.status == OrderStatus.REFUNDED.value, Order.paid_at >= since
            )
        )
        or 0
    )
    expenses = int(
        await session.scalar(
            select(func.coalesce(func.sum(Expense.amount_minor), 0)).where(
                Expense.spent_at >= since_date
            )
        )
        or 0
    )
    paying_users = int(
        await session.scalar(
            select(func.count(distinct(Order.user_id))).where(
                Order.status.in_(PAID_STATUSES), Order.paid_at >= since
            )
        )
        or 0
    )

    plan_data: dict[str, dict[str, float | int]] = {}
    daily_data: dict[str, dict[str, float | int]] = {}
    for offset in range(days):
        day = (now - timedelta(days=days - 1 - offset)).date().isoformat()
        daily_data[day] = {"revenue_minor": 0, "cost_minor": 0, "neurons": 0.0}

    usage_rows = (
        await session.execute(
            select(
                UsageEvent.user_id,
                UsageEvent.tokens,
                UsageEvent.neurons,
                UsageEvent.cost_minor,
                UsageEvent.created_at,
                Product.title,
            )
            .outerjoin(Subscription, Subscription.id == UsageEvent.subscription_id)
            .outerjoin(Product, Product.id == Subscription.product_id)
        )
    ).all()

    neurons_spent = 0.0
    tokens = 0
    ai_cost = 0
    active_users: set[object] = set()
    for user_id, event_tokens, event_neurons, cost, created, product_title in usage_rows:
        created_at = ensure_aware(created)
        if created_at is None or created_at < since:
            continue
        plan = product_title or FREE_PLAN
        row = plan_data.setdefault(
            plan,
            {
                "revenue_minor": 0,
                "orders_count": 0,
                "neurons": 0.0,
                "tokens": 0,
                "cost_minor": 0,
            },
        )
        value_neurons = float(event_neurons or 0)
        value_tokens = int(event_tokens or 0)
        value_cost = int(cost or 0)
        row["neurons"] = float(row["neurons"]) + value_neurons
        row["tokens"] = int(row["tokens"]) + value_tokens
        row["cost_minor"] = int(row["cost_minor"]) + value_cost
        neurons_spent += value_neurons
        tokens += value_tokens
        ai_cost += value_cost
        active_users.add(user_id)
        day = created_at.date().isoformat()
        if day in daily_data:
            daily_data[day]["cost_minor"] = int(daily_data[day]["cost_minor"]) + value_cost
            daily_data[day]["neurons"] = float(daily_data[day]["neurons"]) + value_neurons

    order_rows = (
        await session.execute(
            select(
                OrderItem.title,
                func.coalesce(func.sum(OrderItem.total_minor), 0),
                func.count(distinct(Order.id)),
            )
            .join(Order, Order.id == OrderItem.order_id)
            .where(Order.status.in_(PAID_STATUSES), Order.paid_at >= since)
            .group_by(OrderItem.title)
        )
    ).all()
    for title, item_revenue, orders_count in order_rows:
        row = plan_data.setdefault(
            title,
            {
                "revenue_minor": 0,
                "orders_count": 0,
                "neurons": 0.0,
                "tokens": 0,
                "cost_minor": 0,
            },
        )
        row["revenue_minor"] = int(row["revenue_minor"]) + int(item_revenue)
        row["orders_count"] = int(row["orders_count"]) + int(orders_count)

    paid_orders = (
        await session.scalars(
            select(Order).where(
                Order.status.in_(PAID_STATUSES), Order.paid_at >= since
            )
        )
    ).all()
    for order in paid_orders:
        paid_at = ensure_aware(order.paid_at)
        if paid_at is None:
            continue
        day = paid_at.date().isoformat()
        if day in daily_data:
            daily_data[day]["revenue_minor"] = (
                int(daily_data[day]["revenue_minor"]) + order.total_minor
            )

    margin = revenue - refunds - expenses - ai_cost
    plans = [
        PlanEconomicsOut(
            plan=plan,
            revenue_minor=int(values["revenue_minor"]),
            orders_count=int(values["orders_count"]),
            neurons_spent=float(values["neurons"]),
            tokens=int(values["tokens"]),
            ai_cost_minor=int(values["cost_minor"]),
            margin_minor=int(values["revenue_minor"]) - int(values["cost_minor"]),
            margin_bp=_margin_bp(
                int(values["revenue_minor"]) - int(values["cost_minor"]),
                int(values["revenue_minor"]),
            ),
        )
        for plan, values in sorted(
            plan_data.items(), key=lambda item: int(item[1]["revenue_minor"]), reverse=True
        )
    ]
    daily = [
        EconomyDayOut(
            day=day,
            revenue_minor=int(values["revenue_minor"]),
            ai_cost_minor=int(values["cost_minor"]),
            neurons_spent=float(values["neurons"]),
            margin_minor=int(values["revenue_minor"]) - int(values["cost_minor"]),
        )
        for day, values in daily_data.items()
    ]
    return EconomicsOut(
        days=days,
        revenue_minor=revenue,
        refunds_minor=refunds,
        expenses_minor=expenses,
        ai_cost_minor=ai_cost,
        neurons_spent=neurons_spent,
        tokens=tokens,
        paying_users=paying_users,
        active_users=len(active_users),
        margin_minor=margin,
        margin_bp=_margin_bp(margin, revenue),
        revenue_per_neuron=revenue / neurons_spent if neurons_spent else 0.0,
        cost_per_neuron=ai_cost / neurons_spent if neurons_spent else 0.0,
        plans=plans,
        daily=daily,
    )
