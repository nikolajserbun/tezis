from __future__ import annotations

from app.core.utils import utcnow
from app.models import Expense, UsageEvent
from app.services import orders, payments


async def test_economics_report_aggregates_revenue_cost_and_neurons(
    session, staff_client, user, product
) -> None:
    order = await orders.create_order(session, user, product_id=product.id)
    await payments.confirm_manual_payment(session, order_id=order.id)
    session.add(
        UsageEvent(
            user_id=user.id,
            kind="chat",
            tokens=10000,
            neurons=20.0,
            cost_minor=500,
        )
    )
    session.add(
        Expense(
            category="Инфраструктура",
            amount_minor=100,
            spent_at=utcnow().date(),
            note="тест",
        )
    )
    await session.commit()

    response = await staff_client.get("/api/v1/admin/economics?days=7")
    assert response.status_code == 200
    body = response.json()

    assert body["days"] == 7
    assert body["revenue_minor"] == 99000
    assert body["ai_cost_minor"] == 500
    assert body["expenses_minor"] == 100
    assert body["neurons_spent"] >= 20
    assert body["tokens"] >= 10000
    assert body["paying_users"] == 1
    assert body["active_users"] >= 1
    assert body["margin_minor"] == (
        body["revenue_minor"]
        - body["refunds_minor"]
        - body["expenses_minor"]
        - body["ai_cost_minor"]
    )
    assert len(body["daily"]) == 7
    assert any(
        plan["plan"] == product.title and plan["revenue_minor"] == 99000
        for plan in body["plans"]
    )
    assert any(
        plan["plan"] == "Бесплатный доступ" and plan["ai_cost_minor"] == 500
        for plan in body["plans"]
    )


async def test_economics_report_requires_owner(client, user_headers) -> None:
    response = await client.get("/api/v1/admin/economics", headers=user_headers)
    assert response.status_code == 403
