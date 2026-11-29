from __future__ import annotations

from datetime import timedelta

import pytest

from app.core.errors import ValidationError
from app.core.utils import ensure_aware, utcnow
from app.models import UsageEvent
from app.schemas import CouponCreateIn
from app.services import chat, coupons, orders, payments, subscriptions


async def test_coupon_grants_credit_and_trial(session, user, owner, product) -> None:
    created = await coupons.create_coupon(
        session,
        CouponCreateIn(
            code="start3",
            title="Пробные 3 дня",
            bonus_neurons=100,
            trial_days=3,
            product_id=product.id,
            max_uses=2,
        ),
        actor=owner,
    )
    assert created.code == "START3"

    result = await coupons.redeem(session, user, " start3 ")
    assert result.trial_applied is True
    assert result.trial_days == 3
    assert result.plan_title == product.title
    assert result.bonus_neurons == 100

    usage = await subscriptions.usage(session, user)
    assert usage.neurons_credit == 100
    assert usage.has_subscription is True
    assert usage.plan_title == product.title
    sub = await subscriptions.get_active(session, user.id)
    assert sub is not None
    remaining = (ensure_aware(sub.expires_at) - utcnow()).total_seconds()
    assert 2 * 86400 < remaining <= 3 * 86400

    with pytest.raises(ValidationError, match="уже активировали"):
        await coupons.redeem(session, user, "START3")


async def test_coupon_max_uses_is_enforced(session, user, referrer, product) -> None:
    await coupons.create_coupon(
        session,
        CouponCreateIn(
            code="ONEONLY",
            title="Один раз",
            bonus_neurons=50,
            max_uses=1,
        ),
    )
    await coupons.redeem(session, user, "oneonly")
    with pytest.raises(ValidationError, match="исчерпан"):
        await coupons.redeem(session, referrer, "ONEONLY")


async def test_coupon_requires_bonus_or_trial(session) -> None:
    with pytest.raises(ValidationError, match="бонус"):
        await coupons.create_coupon(
            session, CouponCreateIn(code="EMPTY", title="Пустой")
        )
    with pytest.raises(ValidationError, match="тариф"):
        await coupons.create_coupon(
            session,
            CouponCreateIn(code="NOTRIAL", title="Без тарифа", trial_days=3),
        )


async def test_coupon_admin_and_redemption_api(client, staff_client, user, user_headers) -> None:
    forbidden = await client.post(
        "/api/v1/admin/coupons",
        headers=user_headers,
        json={"code": "APITEST", "title": "Через API", "bonus_neurons": 25},
    )
    assert forbidden.status_code == 403

    created = await staff_client.post(
        "/api/v1/admin/coupons",
        json={"code": "apitest", "title": "Через API", "bonus_neurons": 25},
    )
    assert created.status_code == 200
    assert created.json()["code"] == "APITEST"

    redeemed = await client.post(
        "/api/v1/me/coupons/redeem",
        headers=user_headers,
        json={"code": "apitest"},
    )
    assert redeemed.status_code == 200
    assert redeemed.json()["bonus_neurons"] == 25

    usage = await client.get("/api/v1/me/usage", headers=user_headers)
    assert usage.json()["neurons_credit"] == 25


async def test_top_up_pack_grants_and_refund_revokes_credit(
    session, user, digital_product
) -> None:
    digital_product.neurons_pack = 500
    await session.commit()

    order = await orders.create_order(session, user, product_id=digital_product.id)
    await payments.confirm_stars_payment(
        session,
        order_id=order.id,
        user_tg_id=user.tg_id,
        charge_id="pack-charge",
        amount_stars=order.total_stars,
    )
    await session.refresh(user)
    assert user.neurons_credit == 500

    await payments.refund_order(session, order_id=order.id, admin=user)
    await session.refresh(user)
    assert user.neurons_credit == 0


async def test_credit_extends_limit_only_after_base_is_spent(session, user, fake_chat_llm) -> None:
    user.neurons_credit = 100
    session.add(
        UsageEvent(user_id=user.id, kind="chat", tokens=0, neurons=500.0)
    )
    await session.commit()

    allowed, active, is_free, used, limit = await subscriptions.check_limit(session, user)
    assert allowed and active is None and is_free
    assert used == 500 and limit == 500

    await chat.ask(session, user=user, message="Вопрос", web_search=False)
    await session.refresh(user)
    assert user.neurons_credit == pytest.approx(97.0)
    assert user.neurons_credit_spent == pytest.approx(3.0)

    usage = await subscriptions.usage(session, user)
    assert usage.neurons_limit == pytest.approx(600.0)
    assert usage.neurons_used == pytest.approx(503.0)
    assert usage.neurons_left == pytest.approx(97.0)

    session.add(
        UsageEvent(user_id=user.id, kind="chat", tokens=0, neurons=97.0)
    )
    await session.commit()
    allowed, _active, _free, used, limit = await subscriptions.check_limit(session, user)
    assert not allowed and used >= limit


async def test_credit_spend_resets_with_weekly_window(session, user, product) -> None:
    sub = await subscriptions.create_or_extend(session, user=user, product=product)
    user.neurons_credit = 50
    session.add(
        UsageEvent(
            user_id=user.id,
            subscription_id=sub.id,
            kind="chat",
            tokens=0,
            neurons=100.0,
        )
    )
    await session.commit()

    await subscriptions.charge_credit(
        session,
        user,
        base_limit=float(product.neurons_per_week),
        used_before=100.0,
        neurons=25.0,
    )
    assert user.neurons_credit == 25
    assert user.neurons_credit_spent == 25

    sub = await subscriptions.get_active(session, user.id)
    assert sub is not None
    sub.current_period_start = utcnow() - timedelta(days=8)
    sub.current_period_end = utcnow() - timedelta(days=1)
    sub.expires_at = utcnow() + timedelta(days=10)
    await session.commit()

    allowed, active, is_free, used, limit = await subscriptions.check_limit(session, user)
    assert allowed and active is not None and not is_free
    assert used == 0 and user.neurons_credit_spent == 0
    assert limit == float(product.neurons_per_week)
    assert user.neurons_credit == 25
