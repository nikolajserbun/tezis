from __future__ import annotations

from datetime import timedelta

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.utils import utcnow
from app.models import Attribution, Broadcast, BroadcastStatus, Referral
from app.schemas import (
    GrowthBroadcastOut,
    GrowthOut,
    GrowthSourceOut,
)
from app.services import promotions


def _conversion(activations: int, visits: int) -> int:
    if visits <= 0:
        return 0
    return min(10_000, round(activations * 10_000 / visits))


async def report(session: AsyncSession, days: int = 30) -> GrowthOut:
    now = utcnow()
    start = now - timedelta(days=days)

    visits = int(
        await session.scalar(
            select(func.count(Attribution.id)).where(Attribution.created_at >= start)
        )
        or 0
    )
    activations = int(
        await session.scalar(
            select(func.count(Attribution.id)).where(
                Attribution.activated_at.is_not(None),
                Attribution.activated_at >= start,
            )
        )
        or 0
    )
    referrals = int(
        await session.scalar(
            select(func.count(Referral.id)).where(Referral.created_at >= start)
        )
        or 0
    )

    visit_rows = (
        await session.execute(
            select(Attribution.source, func.count(Attribution.id))
            .where(Attribution.created_at >= start)
            .group_by(Attribution.source)
        )
    ).all()
    activation_rows = (
        await session.execute(
            select(Attribution.source, func.count(Attribution.id))
            .where(
                Attribution.activated_at.is_not(None),
                Attribution.activated_at >= start,
            )
            .group_by(Attribution.source)
        )
    ).all()
    activated_by_source = {str(source): int(count) for source, count in activation_rows}
    sources = [
        GrowthSourceOut(
            source=str(source).strip() or "direct",
            visits=int(count),
            activations=activated_by_source.get(str(source), 0),
            conversion_bp=_conversion(activated_by_source.get(str(source), 0), int(count)),
        )
        for source, count in visit_rows
    ]
    sources.sort(key=lambda item: item.visits, reverse=True)

    upcoming = list(
        (
            await session.scalars(
                select(Broadcast)
                .where(
                    Broadcast.status.in_(
                        [BroadcastStatus.DRAFT.value, BroadcastStatus.SCHEDULED.value]
                    )
                )
                .order_by(Broadcast.created_at.desc())
                .limit(50)
            )
        ).all()
    )
    upcoming.sort(key=lambda row: (row.scheduled_at is None, row.scheduled_at or now))
    upcoming = upcoming[:10]
    scheduled_count = sum(
        1 for row in upcoming if row.status == BroadcastStatus.SCHEDULED.value
    )
    active_promotions = await promotions.list_active(session)

    return GrowthOut(
        days=days,
        visits=visits,
        activations=activations,
        conversion_bp=_conversion(activations, visits),
        referrals=referrals,
        active_promotions=len(active_promotions),
        scheduled_broadcasts=scheduled_count,
        sources=sources,
        promotions=active_promotions,
        schedule=[
            GrowthBroadcastOut(
                id=row.id,
                title=row.title,
                status=row.status,
                scheduled_at=row.scheduled_at,
                segment=row.segment or {},
            )
            for row in upcoming
        ],
    )
