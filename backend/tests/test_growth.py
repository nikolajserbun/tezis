from __future__ import annotations

from httpx import ASGITransport, AsyncClient

from app.main import app

DEV_CREDENTIALS = {"email": "owner@test.local", "password": "test-password-123"}


async def test_refresh_rotates_and_revokes_family_on_reuse(client) -> None:
    first = await client.post("/api/v1/auth/dev", json=DEV_CREDENTIALS)
    assert first.status_code == 200
    old_refresh = first.cookies.get("tezis_refresh")
    old_access = first.json()["access_token"]
    assert old_refresh

    rotated = await client.post("/api/v1/auth/refresh")
    assert rotated.status_code == 200
    assert rotated.json()["access_token"] != old_access
    new_refresh = rotated.cookies.get("tezis_refresh")
    assert new_refresh and new_refresh != old_refresh

    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="http://test",
        cookies={"tezis_refresh": old_refresh},
    ) as replay:
        reused = await replay.post("/api/v1/auth/refresh")
    assert reused.status_code == 401

    # The replay invalidated the whole family, including the freshly issued token.
    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="http://test",
        cookies={"tezis_refresh": new_refresh},
    ) as stolen:
        revoked = await stolen.post("/api/v1/auth/refresh")
    assert revoked.status_code == 401


async def test_attribution_first_touch_and_growth_report(
    client, staff_client, user_headers, referrer
) -> None:
    visit = await client.post(
        "/api/v1/attribution",
        json={
            "visitor_id": "visitor_growth_001",
            "source": "telegram",
            "medium": "post",
            "campaign": "spring",
            "ref": referrer.referral_code.lower(),
            "path": "/content-plan-expert",
        },
    )
    assert visit.status_code == 200

    duplicate = await client.post(
        "/api/v1/attribution",
        json={"visitor_id": "visitor_growth_001", "source": "other"},
    )
    assert duplicate.status_code == 200

    claimed = await client.post(
        "/api/v1/attribution/claim",
        headers=user_headers,
        json={"visitor_id": "visitor_growth_001"},
    )
    assert claimed.status_code == 200

    growth = await staff_client.get("/api/v1/admin/growth")
    assert growth.status_code == 200
    report = growth.json()
    assert report["visits"] >= 1
    assert report["activations"] >= 1
    assert any(row["source"] == "telegram" for row in report["sources"])
    assert report["referrals"] >= 1


async def test_admin_can_list_and_revoke_sessions(client, staff_client) -> None:
    login = await client.post("/api/v1/auth/dev", json=DEV_CREDENTIALS)
    assert login.status_code == 200

    listed = await staff_client.get("/api/v1/admin/sessions")
    assert listed.status_code == 200
    active = [row for row in listed.json() if row["active"]]
    assert len(active) >= 1

    revoked = await staff_client.delete(f"/api/v1/admin/sessions/{active[0]['id']}")
    assert revoked.status_code == 200
    after = await staff_client.get("/api/v1/admin/sessions")
    assert all(row["id"] != active[0]["id"] or not row["active"] for row in after.json())
