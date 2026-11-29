from __future__ import annotations

from uuid import UUID

from sqlalchemy import select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import NotFound, ValidationError
from app.core.utils import ensure_aware, utcnow
from app.models import Coupon, CouponRedemption, Product, User
from app.schemas import (
    CouponCreateIn,
    CouponOut,
    CouponRedeemOut,
    CouponUpdateIn,
)
from app.services import subscriptions


def normalize_code(value: str) -> str:
    code = "".join(value.split()).upper()
    if not code:
        raise ValidationError("Введите промокод")
    if len(code) > 32:
        raise ValidationError("Промокод слишком длинный")
    return code


async def list_coupons(session: AsyncSession) -> list[CouponOut]:
    rows = (
        await session.execute(
            select(Coupon, Product.title)
            .outerjoin(Product, Product.id == Coupon.product_id)
            .order_by(Coupon.created_at.desc())
        )
    ).all()
    return [
        CouponOut(
            id=coupon.id,
            code=coupon.code,
            title=coupon.title,
            description=coupon.description,
            bonus_neurons=float(coupon.bonus_neurons or 0),
            trial_days=coupon.trial_days,
            product_id=coupon.product_id,
            product_title=title,
            max_uses=coupon.max_uses,
            used_count=coupon.used_count,
            expires_at=coupon.expires_at,
            is_active=coupon.is_active,
            created_at=coupon.created_at,
        )
        for coupon, title in rows
    ]


async def get_coupon(session: AsyncSession, coupon_id: UUID) -> Coupon:
    coupon = await session.get(Coupon, coupon_id)
    if coupon is None:
        raise NotFound("Промокод не найден")
    return coupon


def _validate_effect(
    *, bonus_neurons: float, trial_days: int | None, product_id: UUID | None
) -> None:
    if bonus_neurons <= 0 and not trial_days:
        raise ValidationError("Укажите бонус Neurons или пробный период")
    if trial_days and product_id is None:
        raise ValidationError("Для пробного периода выберите тариф подписки")


async def create_coupon(
    session: AsyncSession, payload: CouponCreateIn, actor: User | None = None
) -> CouponOut:
    code = normalize_code(payload.code)
    if await session.scalar(select(Coupon.id).where(Coupon.code == code)):
        raise ValidationError("Такой промокод уже существует")
    if payload.product_id is not None:
        product = await session.get(Product, payload.product_id)
        if product is None or not product.is_subscription:
            raise ValidationError("Пробный период доступен только для тарифа подписки")
    _validate_effect(
        bonus_neurons=payload.bonus_neurons,
        trial_days=payload.trial_days,
        product_id=payload.product_id,
    )

    coupon = Coupon(
        code=code,
        title=payload.title,
        description=payload.description,
        bonus_neurons=payload.bonus_neurons,
        trial_days=payload.trial_days,
        product_id=payload.product_id,
        max_uses=payload.max_uses,
        expires_at=payload.expires_at,
        is_active=payload.is_active,
        created_by_id=actor.id if actor is not None else None,
    )
    session.add(coupon)
    await session.commit()
    await session.refresh(coupon)
    for row in await list_coupons(session):
        if row.id == coupon.id:
            return row
    raise NotFound("Промокод не найден")


async def update_coupon(
    session: AsyncSession, coupon: Coupon, payload: CouponUpdateIn
) -> CouponOut:
    fields = payload.model_dump(exclude_unset=True)
    if "code" in fields and fields["code"] is not None:
        code = normalize_code(fields["code"])
        duplicate = await session.scalar(
            select(Coupon.id).where(Coupon.code == code, Coupon.id != coupon.id)
        )
        if duplicate is not None:
            raise ValidationError("Такой промокод уже существует")
        fields["code"] = code

    for field, value in fields.items():
        setattr(coupon, field, value)

    if coupon.product_id is not None:
        product = await session.get(Product, coupon.product_id)
        if product is None or not product.is_subscription:
            raise ValidationError("Пробный период доступен только для тарифа подписки")
    _validate_effect(
        bonus_neurons=float(coupon.bonus_neurons or 0),
        trial_days=coupon.trial_days,
        product_id=coupon.product_id,
    )

    await session.commit()
    await session.refresh(coupon)
    for row in await list_coupons(session):
        if row.id == coupon.id:
            return row
    raise NotFound("Промокод не найден")


async def deactivate_coupon(session: AsyncSession, coupon: Coupon) -> None:
    coupon.is_active = False
    await session.commit()


async def redeem(session: AsyncSession, user: User, code: str) -> CouponRedeemOut:
    normalized = normalize_code(code)
    coupon = await session.scalar(select(Coupon).where(Coupon.code == normalized))
    if coupon is None:
        raise NotFound("Промокод не найден")
    if not coupon.is_active:
        raise ValidationError("Промокод отключён")
    expires = ensure_aware(coupon.expires_at)
    if expires is not None and expires <= utcnow():
        raise ValidationError("Срок действия промокода истёк")

    already = await session.scalar(
        select(CouponRedemption.id).where(
            CouponRedemption.coupon_id == coupon.id,
            CouponRedemption.user_id == user.id,
        )
    )
    if already is not None:
        raise ValidationError("Вы уже активировали этот промокод")

    claim = await session.execute(
        update(Coupon)
        .where(
            Coupon.id == coupon.id,
            Coupon.is_active.is_(True),
            Coupon.used_count < Coupon.max_uses,
        )
        .values(used_count=Coupon.used_count + 1)
        .execution_options(synchronize_session="fetch")
    )
    if int(getattr(claim, "rowcount", 0) or 0) != 1:
        raise ValidationError("Промокод исчерпан или отключён")

    bonus = float(coupon.bonus_neurons or 0)
    if bonus > 0:
        user.neurons_credit = max(float(user.neurons_credit or 0), 0.0) + bonus

    trial_applied = False
    trial_days = 0
    plan_title: str | None = None
    if coupon.trial_days and coupon.product_id is not None:
        if await subscriptions.get_active(session, user.id) is None:
            product = await session.get(Product, coupon.product_id)
            if product is not None and product.is_subscription:
                await subscriptions.create_or_extend(
                    session,
                    user=user,
                    product=product,
                    duration_days=coupon.trial_days,
                )
                trial_applied = True
                trial_days = coupon.trial_days
                plan_title = product.title

    session.add(
        CouponRedemption(
            coupon_id=coupon.id,
            user_id=user.id,
            bonus_neurons=bonus,
            trial_days=trial_days,
        )
    )
    try:
        await session.flush()
    except IntegrityError as exc:
        # A parallel redemption for the same user lost the unique-constraint
        # race; roll back the claim and the credit before reporting it.
        await session.rollback()
        raise ValidationError("Вы уже активировали этот промокод") from exc

    await session.commit()
    usage = await subscriptions.usage(session, user)
    return CouponRedeemOut(
        code=coupon.code,
        bonus_neurons=bonus,
        trial_applied=trial_applied,
        trial_days=trial_days,
        plan_title=plan_title,
        neurons_left=usage.neurons_left,
    )
