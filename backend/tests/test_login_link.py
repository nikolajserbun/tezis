from __future__ import annotations

from uuid import uuid4

from app.core.config import settings
from app.core.security import create_access_token
from app.services import users


def _link(tg_id: int, token_type: str = "login_link") -> dict[str, str]:
    return {
        "token": create_access_token(
            user_id=str(uuid4()),
            tg_id=tg_id,
            role="owner",
            token_type=token_type,
            expires_minutes=10,
        )
    }


async def test_login_link_issues_full_session(client, session) -> None:
    owner, _ = await users.get_or_create_user(
        session, tg_id=settings.owner_tg_id, username="link-owner"
    )

    response = await client.post("/api/v1/auth/login-link", json=_link(owner.tg_id))

    assert response.status_code == 200
    assert response.json()["user"]["role"] == "owner"
    assert response.cookies.get("tezis_refresh")


async def test_login_link_never_accepts_an_access_token(client) -> None:
    response = await client.post(
        "/api/v1/auth/login-link", json=_link(settings.owner_tg_id, "access")
    )
    assert response.status_code == 401


async def test_login_link_is_owner_only(client) -> None:
    response = await client.post("/api/v1/auth/login-link", json=_link(999999))
    assert response.status_code == 403
