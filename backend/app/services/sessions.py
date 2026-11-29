from __future__ import annotations

from datetime import timedelta
from uuid import UUID, uuid4

from sqlalchemy import func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import Unauthorized
from app.core.security import generate_refresh_token, hash_refresh_token
from app.core.utils import aware, utcnow
from app.models import RefreshSession, User

REFRESH_DAYS = 30


async def issue(
    session: AsyncSession,
    user_id: UUID,
    *,
    family_id: UUID | None = None,
) -> tuple[RefreshSession, str]:
    """Create one refresh token; only its SHA-256 hash is persisted."""
    token = generate_refresh_token()
    row = RefreshSession(
        user_id=user_id,
        family_id=family_id or uuid4(),
        token_hash=hash_refresh_token(token),
        expires_at=utcnow() + timedelta(days=REFRESH_DAYS),
    )
    session.add(row)
    await session.flush()
    return row, token


async def rotate(
    session: AsyncSession, token: str
) -> tuple[User, RefreshSession, str]:
    """Exchange a refresh token for a new access session.

    A rotated token that is presented again invalidates its whole family: this
    is the standard way to detect a stolen cookies without waiting for expiry.
    """
    token_hash = hash_refresh_token(token)
    row = await session.scalar(
        select(RefreshSession).where(RefreshSession.token_hash == token_hash)
    )
    if row is None:
        raise Unauthorized("Сессия не найдена. Войдите через Telegram")

    if row.revoked_at is not None:
        await revoke_family(session, row.family_id)
        raise Unauthorized("Сессия была отозвана. Войдите через Telegram")

    if aware(row.expires_at) <= utcnow():
        raise Unauthorized("Срок сессии истёк. Войдите через Telegram")

    user = await session.get(User, row.user_id)
    if user is None or user.is_blocked:
        raise Unauthorized("Пользователь недоступен")

    now = utcnow()
    row.revoked_at = now
    row.last_used_at = now
    new_row, new_token = await issue(session, user.id, family_id=row.family_id)
    await session.commit()
    await session.refresh(new_row)
    return user, new_row, new_token


async def revoke_family(session: AsyncSession, family_id: UUID) -> None:
    await session.execute(
        update(RefreshSession)
        .where(
            RefreshSession.family_id == family_id,
            RefreshSession.revoked_at.is_(None),
        )
        .values(revoked_at=utcnow())
    )
    await session.commit()


async def revoke_token(session: AsyncSession, token: str) -> None:
    row = await session.scalar(
        select(RefreshSession).where(
            RefreshSession.token_hash == hash_refresh_token(token)
        )
    )
    if row is not None:
        await revoke_family(session, row.family_id)


async def revoke_by_id(session: AsyncSession, session_id: UUID) -> bool:
    row = await session.get(RefreshSession, session_id)
    if row is None:
        return False
    await revoke_family(session, row.family_id)
    return True


async def revoke_all(session: AsyncSession) -> int:
    active = int(
        await session.scalar(
            select(func.count(RefreshSession.id)).where(
                RefreshSession.revoked_at.is_(None)
            )
        )
        or 0
    )
    await session.execute(
        update(RefreshSession)
        .where(RefreshSession.revoked_at.is_(None))
        .values(revoked_at=utcnow())
    )
    await session.commit()
    return active


async def list_sessions(session: AsyncSession) -> list[tuple[RefreshSession, User]]:
    rows = (
        await session.execute(
            select(RefreshSession, User)
            .join(User, User.id == RefreshSession.user_id)
            .order_by(RefreshSession.created_at.desc())
            .limit(100)
        )
    ).all()
    return [(row[0], row[1]) for row in rows]
