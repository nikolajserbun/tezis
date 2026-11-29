from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user, rate_limit
from app.core.db import get_session
from app.models import User
from app.schemas import AttributionClaimIn, AttributionIn, ProductOut, PromotionOut
from app.services import attribution, catalog, promotions

router = APIRouter(tags=["public"])


@router.get("/health/live")
async def live() -> dict[str, str]:
    return {"status": "ok"}


@router.get("/health/ready")
async def ready(session: AsyncSession = Depends(get_session)) -> dict[str, str]:
    await session.execute(text("SELECT 1"))
    return {"status": "ready"}


@router.get("/promotions", response_model=list[PromotionOut])
async def promotion_list(session: AsyncSession = Depends(get_session)) -> list[PromotionOut]:
    return await promotions.list_active(session)


@router.post(
    "/attribution",
    dependencies=[Depends(rate_limit("attribution-record", 60, 60))],
)
async def attribution_record(
    payload: AttributionIn,
    session: AsyncSession = Depends(get_session),
) -> dict[str, bool]:
    await attribution.record(
        session,
        visitor_id=payload.visitor_id,
        source=payload.source,
        medium=payload.medium,
        campaign=payload.campaign,
        ref_code=payload.ref.upper(),
        path=payload.path,
    )
    return {"ok": True}


@router.post(
    "/attribution/claim",
    dependencies=[Depends(rate_limit("attribution-claim", 30, 60))],
)
async def attribution_claim(
    payload: AttributionClaimIn,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> dict[str, bool]:
    await attribution.claim(session, user, payload.visitor_id)
    return {"ok": True}


@router.get("/catalog", response_model=list[ProductOut])
async def catalog_list(
    kind: str | None = None, session: AsyncSession = Depends(get_session)
) -> list[ProductOut]:
    products = await catalog.list_products(session, kind=kind, active_only=True)
    return [ProductOut.model_validate(product) for product in products]


@router.get("/catalog/{slug}", response_model=ProductOut)
async def catalog_detail(
    slug: str, session: AsyncSession = Depends(get_session)
) -> ProductOut:
    product = await catalog.get_product_by_slug(session, slug)
    return ProductOut.model_validate(product)
