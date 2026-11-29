from __future__ import annotations

from uuid import UUID

from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import NotFound, ValidationError
from app.core.utils import ensure_aware, utcnow
from app.models import Coupon, Promotion, User
from app.schemas import PromotionCreateIn, PromotionOut, PromotionUpdateIn


def _normalize_code(value: str | None) -> str | None:
    if value is None:
        return None
    normalized = "".join(value.split()).upper()
    return normalized or None


def _validate_window(starts_at, ends_at) -> None:
    start = ensure_aware(starts_at)
    end = ensure_aware(ends_at)
    if start is not None and end is not None and end <= start:
        raise ValidationError("Дата окончания должна быть позже даты начала")


async def _validate_coupon(session: AsyncSession, code: str | None) -> str | None:
    normalized = _normalize_code(code)
    if normalized is None:
        return None
    if await session.scalar(select(Coupon.id).where(Coupon.code == normalized)) is None:
        raise ValidationError(f"Промокод {normalized} не найден")
    return normalized


async def list_active(session: AsyncSession) -> list[PromotionOut]:
    now = utcnow()
    rows = (
        await session.scalars(
            select(Promotion)
            .where(
                Promotion.is_active.is_(True),
                or_(Promotion.starts_at.is_(None), Promotion.starts_at <= now),
                or_(Promotion.ends_at.is_(None), Promotion.ends_at > now),
            )
            .order_by(Promotion.sort_order, Promotion.created_at)
        )
    ).all()
    return [PromotionOut.model_validate(row) for row in rows]


async def list_all(session: AsyncSession) -> list[PromotionOut]:
    rows = (
        await session.scalars(
            select(Promotion).order_by(Promotion.sort_order, Promotion.created_at.desc())
        )
    ).all()
    return [PromotionOut.model_validate(row) for row in rows]


async def get_promotion(session: AsyncSession, promotion_id: UUID) -> Promotion:
    promotion = await session.get(Promotion, promotion_id)
    if promotion is None:
        raise NotFound("Акция не найдена")
    return promotion


async def create_promotion(
    session: AsyncSession, payload: PromotionCreateIn, actor: User | None = None
) -> PromotionOut:
    coupon_code = await _validate_coupon(session, payload.coupon_code)
    _validate_window(payload.starts_at, payload.ends_at)
    promotion = Promotion(
        title=payload.title,
        badge=payload.badge,
        description=payload.description,
        cta_label=payload.cta_label,
        cta_url=payload.cta_url,
        coupon_code=coupon_code,
        starts_at=payload.starts_at,
        ends_at=payload.ends_at,
        is_active=payload.is_active,
        sort_order=payload.sort_order,
        created_by_id=actor.id if actor is not None else None,
    )
    session.add(promotion)
    await session.commit()
    await session.refresh(promotion)
    return PromotionOut.model_validate(promotion)


async def update_promotion(
    session: AsyncSession, promotion: Promotion, payload: PromotionUpdateIn
) -> PromotionOut:
    fields = payload.model_dump(exclude_unset=True)
    if "coupon_code" in fields:
        fields["coupon_code"] = await _validate_coupon(session, fields["coupon_code"])
    starts_at = fields.get("starts_at", promotion.starts_at)
    ends_at = fields.get("ends_at", promotion.ends_at)
    _validate_window(starts_at, ends_at)
    for field, value in fields.items():
        setattr(promotion, field, value)
    await session.commit()
    await session.refresh(promotion)
    return PromotionOut.model_validate(promotion)


async def deactivate_promotion(session: AsyncSession, promotion: Promotion) -> None:
    promotion.is_active = False
    await session.commit()
