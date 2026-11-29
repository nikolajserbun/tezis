from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.utils import utcnow
from app.models import Attribution, User
from app.services import analytics, referrals


async def record(
    session: AsyncSession,
    *,
    visitor_id: str,
    source: str,
    medium: str,
    campaign: str,
    ref_code: str,
    path: str,
) -> Attribution:
    """Store the first touch only: later visits never rewrite the source."""
    row = await session.scalar(
        select(Attribution).where(Attribution.visitor_id == visitor_id)
    )
    if row is not None:
        return row

    row = Attribution(
        visitor_id=visitor_id,
        source=source,
        medium=medium,
        campaign=campaign,
        ref_code=ref_code,
        path=path,
    )
    session.add(row)
    try:
        await session.commit()
        await session.refresh(row)
    except IntegrityError:
        # Two simultaneous first visits from the same browser: keep the winner.
        await session.rollback()
        existing = await session.scalar(
            select(Attribution).where(Attribution.visitor_id == visitor_id)
        )
        if existing is None:  # pragma: no cover - only on a broken constraint
            raise
        return existing
    return row


async def claim(session: AsyncSession, user: User, visitor_id: str) -> Attribution:
    """Attach a known user to the first-touch record and apply the ref code."""
    row = await session.scalar(
        select(Attribution).where(Attribution.visitor_id == visitor_id)
    )
    if row is None:
        row = Attribution(visitor_id=visitor_id, source="direct")
        session.add(row)
        await session.flush()

    if row.user_id is None:
        row.user_id = user.id
        row.activated_at = utcnow()
        await session.commit()
        if row.ref_code:
            await referrals.capture_referral(session, user, row.ref_code)
        await analytics.record_event(
            session,
            "signup_attributed",
            user_id=user.id,
            properties={
                "visitor_id": visitor_id,
                "source": row.source,
                "medium": row.medium,
                "campaign": row.campaign,
                "ref": row.ref_code,
                "path": row.path,
            },
        )
    return row
