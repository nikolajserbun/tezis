from __future__ import annotations

from datetime import timedelta

from app.core.utils import utcnow
from app.schemas import CouponCreateIn, PromotionCreateIn, PromotionUpdateIn
from app.services import coupons, promotions


async def test_public_promotions_ignore_inactive_and_expired(session) -> None:
    now = utcnow()
    await promotions.create_promotion(
        session,
        PromotionCreateIn(
            title="Главная акция",
            badge="-20%",
            description="Скидка на годовой тариф",
            sort_order=1,
        ),
    )
    await promotions.create_promotion(
        session,
        PromotionCreateIn(title="Proшлое", ends_at=now - timedelta(days=1)),
    )
    await promotions.create_promotion(
        session,
        PromotionCreateIn(title="Ещё не началось", starts_at=now + timedelta(days=1)),
    )
    inactive = await promotions.create_promotion(
        session, PromotionCreateIn(title="Выключено", is_active=False)
    )
    inactive = await promotions.get_promotion(session, inactive.id)
    await promotions.deactivate_promotion(session, inactive)

    visible = await promotions.list_active(session)
    assert [row.title for row in visible] == ["Главная акция"]


async def test_promotion_links_to_existing_coupon(session) -> None:
    coupon = await coupons.create_coupon(
        session, CouponCreateIn(code="PROMO10", title="Скидка", bonus_neurons=10)
    )
    created = await promotions.create_promotion(
        session,
        PromotionCreateIn(title="Акция с купоном", coupon_code=" promo10 "),
    )
    assert created.coupon_code == coupon.code


async def test_promotion_api_is_admin_only_and_updates_public_list(
    client, staff_client, user_headers
) -> None:
    denied = await client.post(
        "/api/v1/admin/promotions",
        headers=user_headers,
        json={"title": "Через API"},
    )
    assert denied.status_code == 403

    created = await staff_client.post(
        "/api/v1/admin/promotions",
        json={"title": "Через API", "badge": "Новое", "sort_order": 5},
    )
    assert created.status_code == 200
    promotion_id = created.json()["id"]

    public = await client.get("/api/v1/promotions")
    assert public.status_code == 200
    assert any(row["id"] == promotion_id for row in public.json())

    updated = await staff_client.patch(
        f"/api/v1/admin/promotions/{promotion_id}",
        json=PromotionUpdateIn(badge="Только сегодня").model_dump(exclude_unset=True),
    )
    assert updated.status_code == 200
    assert updated.json()["badge"] == "Только сегодня"

    deactivated = await staff_client.delete(f"/api/v1/admin/promotions/{promotion_id}")
    assert deactivated.status_code == 200
    public = await client.get("/api/v1/promotions")
    assert all(row["id"] != promotion_id for row in public.json())


async def test_promotion_rejects_unsafe_link(client, staff_client) -> None:
    response = await staff_client.post(
        "/api/v1/admin/promotions",
        json={"title": "Опасная ссылка", "cta_url": "javascript:alert(1)"},
    )
    assert response.status_code == 422
