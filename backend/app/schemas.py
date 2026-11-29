from __future__ import annotations

import re
from datetime import date, datetime
from typing import Any
from urllib.parse import urlparse
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator


class ORMModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)


# ---------------------------------------------------------------------------
# Users / auth
# ---------------------------------------------------------------------------


class UserOut(ORMModel):
    id: UUID
    tg_id: int
    username: str | None = None
    first_name: str
    last_name: str | None = None
    language: str
    role: str
    referral_code: str
    balance_minor: int
    neurons_bonus: float = 0.0
    neurons_limit_override: float | None = None
    neurons_credit: float = 0.0
    is_blocked: bool
    onboarding_completed: bool
    created_at: datetime


class UserUpdateIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    is_blocked: bool | None = None
    balance_delta_minor: int | None = None
    neurons_bonus: float | None = Field(default=None, ge=-1_000_000, le=1_000_000)
    # null in the payload resets the per-user limit back to the global one.
    neurons_limit_override: float | None = Field(default=None, ge=1, le=10_000_000)


class BrandProfileIn(BaseModel):
    niche: str = Field(default="", max_length=255)
    audience: str = Field(default="", max_length=500)
    tone: str = Field(default="", max_length=255)
    goals: str = Field(default="", max_length=500)
    taboos: str = Field(default="", max_length=500)


class BrandProfileOut(ORMModel):
    niche: str
    audience: str
    tone: str
    goals: str
    taboos: str


class TelegramLoginIn(BaseModel):
    id: int
    first_name: str | None = None
    last_name: str | None = None
    username: str | None = None
    photo_url: str | None = None
    auth_date: int
    hash: str


class InitDataIn(BaseModel):
    init_data: str


class DevLoginIn(BaseModel):
    email: str
    password: str


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


# ---------------------------------------------------------------------------
# Catalog / cart
# ---------------------------------------------------------------------------


class ProductOut(ORMModel):
    id: UUID
    slug: str
    title: str
    description: str
    kind: str
    price_minor: int
    currency: str
    price_stars: int | None = None
    duration_days: int | None = None
    neurons_per_week: float = 0.0
    neurons_pack: float = 0.0
    brand_limit: int
    file_key: str | None = None
    cover_url: str | None = None
    features: list[Any]
    is_active: bool
    sort_order: int


class CartItemOut(BaseModel):
    id: UUID
    product: ProductOut
    quantity: int


class CartOut(BaseModel):
    items: list[CartItemOut]
    subtotal_minor: int
    total_stars: int


class CartAddIn(BaseModel):
    product_id: UUID
    quantity: int = Field(default=1, ge=1, le=20)


# ---------------------------------------------------------------------------
# Orders / payments
# ---------------------------------------------------------------------------


class OrderItemOut(ORMModel):
    id: UUID
    product_id: UUID | None = None
    title: str
    kind: str
    unit_price_minor: int
    unit_price_stars: int
    quantity: int
    total_minor: int
    total_stars: int


class PaymentOut(ORMModel):
    id: UUID
    provider: str
    provider_payment_id: str
    telegram_charge_id: str | None = None
    amount_minor: int
    amount_stars: int
    currency: str
    status: str
    created_at: datetime


class OrderOut(ORMModel):
    id: UUID
    status: str
    subtotal_minor: int
    discount_minor: int
    total_minor: int
    total_stars: int
    currency: str
    created_at: datetime
    paid_at: datetime | None = None
    fulfilled_at: datetime | None = None
    items: list[OrderItemOut] = []
    payments: list[PaymentOut] = []


class OrderCreateIn(BaseModel):
    product_id: UUID | None = None
    idempotency_key: str | None = Field(default=None, max_length=80)


class InvoiceOut(BaseModel):
    order_id: UUID
    invoice_url: str
    total_stars: int
    total_minor: int


# ---------------------------------------------------------------------------
# Subscriptions / Neurons
# ---------------------------------------------------------------------------


class SubscriptionOut(ORMModel):
    id: UUID
    user_id: UUID
    product_id: UUID
    product_title: str | None = None
    status: str
    started_at: datetime
    current_period_start: datetime
    current_period_end: datetime
    expires_at: datetime
    auto_renew: bool
    neurons_limit: float = 0.0
    neurons_used: float = 0.0
    source_order_id: UUID | None = None


class SubscriptionUpdateIn(BaseModel):
    """Owner adjustments to one active subscription."""

    model_config = ConfigDict(extra="forbid")

    neurons_per_week: float | None = Field(default=None, ge=0, le=10_000_000)
    expires_at: datetime | None = None


class UsageOut(BaseModel):
    has_subscription: bool
    plan_title: str | None = None
    neurons_limit: float = 0.0
    neurons_used: float = 0.0
    neurons_left: float = 0.0
    # Unspent one-off Neurons from top-ups and coupons.
    neurons_credit: float = 0.0
    # Next weekly refill; None means the free budget never refreshes.
    resets_at: datetime | None = None
    expires_at: datetime | None = None


class MeOut(BaseModel):
    user: UserOut
    brand: BrandProfileOut | None = None
    usage: UsageOut


class GenerationIn(BaseModel):
    kind: str = Field(default="post", max_length=32)
    platform: str = Field(default="telegram", max_length=32)
    topic: str = Field(default="", max_length=500)


class AdaptIn(BaseModel):
    platform: str = Field(default="telegram", max_length=32)


class ChatIn(BaseModel):
    message: str = Field(min_length=1, max_length=2000)
    web_search: bool = True


class ChatSourceOut(BaseModel):
    title: str
    url: str
    snippet: str


class ChatOut(BaseModel):
    id: UUID
    role: str = "assistant"
    answer: str
    sources: list[ChatSourceOut] = Field(default_factory=list)
    demo_mode: bool = False
    tokens: int = 0
    cost_minor: int = 0
    neurons_left: float = 0.0
    created_at: datetime


class ChatMessageOut(ORMModel):
    id: UUID
    role: str
    content: str
    sources: list[ChatSourceOut] = Field(default_factory=list)
    demo_mode: bool = False
    created_at: datetime


class GenerationOut(ORMModel):
    id: UUID
    kind: str
    platform: str
    topic: str
    result: str
    is_saved: bool
    tokens: int
    cost_minor: int
    created_at: datetime


# ---------------------------------------------------------------------------
# Referrals / payouts
# ---------------------------------------------------------------------------


class ReferralStatsOut(BaseModel):
    code: str
    link: str
    invited_count: int
    activated_count: int
    earned_minor: int
    pending_minor: int
    balance_minor: int
    bonus_minor: int


class PayoutRequestIn(BaseModel):
    amount_minor: int = Field(ge=100000)
    method: str = Field(default="manual", max_length=32)
    requisites: str = Field(min_length=3, max_length=500)


class PayoutOut(ORMModel):
    id: UUID
    user_id: UUID
    amount_minor: int
    method: str
    requisites: str
    status: str
    admin_note: str | None = None
    created_at: datetime
    processed_at: datetime | None = None


class PayoutDecisionIn(BaseModel):
    note: str = Field(default="", max_length=500)


# ---------------------------------------------------------------------------
# Support
# ---------------------------------------------------------------------------


class SupportMessageOut(ORMModel):
    id: UUID
    author_type: str
    text: str
    created_at: datetime


class SupportTicketOut(ORMModel):
    id: UUID
    user_id: UUID
    subject: str
    status: str
    priority: str
    created_at: datetime
    updated_at: datetime
    messages: list[SupportMessageOut] = []


class SupportTicketIn(BaseModel):
    subject: str = Field(default="Обращение", max_length=160)
    message: str = Field(min_length=2, max_length=4000)


class SupportReplyIn(BaseModel):
    text: str = Field(min_length=1, max_length=4000)


# ---------------------------------------------------------------------------
# Broadcasts
# ---------------------------------------------------------------------------


class BroadcastCreateIn(BaseModel):
    title: str = Field(min_length=1, max_length=160)
    text: str = Field(min_length=1, max_length=4000)
    segment: dict[str, Any] = Field(default_factory=lambda: {"type": "all"})
    scheduled_at: datetime | None = None


class BroadcastOut(ORMModel):
    id: UUID
    title: str
    text: str
    segment: dict[str, Any]
    status: str
    scheduled_at: datetime | None = None
    sent_count: int
    failed_count: int
    created_at: datetime


# ---------------------------------------------------------------------------
# Admin
# ---------------------------------------------------------------------------


def _safe_file_key(value: str | None) -> str | None:
    """Only relative asset paths from a fixed allowlist of characters."""
    if value is None:
        return None
    if (
        not value
        or value.startswith("/")
        or "\\" in value
        or ".." in value.split("/")
        or not re.fullmatch(r"[A-Za-z0-9_./-]+", value)
    ):
        raise ValueError("file_key должен быть относительным путём внутри assets")
    return value


def _normalize_coupon_code(value: str | None) -> str | None:
    if value is None:
        return None
    normalized = "".join(value.split()).upper()
    return normalized or None


def _safe_promo_url(value: str | None) -> str | None:
    """Allow internal paths and HTTPS links; reject anything executable."""
    if value is None:
        return None
    value = value.strip()
    if not value:
        return None
    if value.startswith("/") and not value.startswith("//"):
        return value
    parsed = urlparse(value)
    if parsed.scheme == "https" and parsed.netloc:
        return value
    raise ValueError("Ссылка должна быть внутренним путём или HTTPS-адресом")


class ProductCreateIn(BaseModel):
    slug: str = Field(min_length=2, max_length=80)
    title: str = Field(min_length=2, max_length=160)
    description: str = ""
    kind: str = "digital"
    price_minor: int = Field(ge=0)
    currency: str = "RUB"
    price_stars: int | None = Field(default=None, ge=0)
    duration_days: int | None = Field(default=None, ge=1)
    neurons_per_week: float = Field(default=0.0, ge=0)
    neurons_pack: float = Field(default=0.0, ge=0, le=10_000_000)
    brand_limit: int = Field(default=1, ge=1)
    file_key: str | None = None
    cover_url: str | None = None
    features: list[str] = Field(default_factory=list)
    is_active: bool = True
    sort_order: int = 0

    @field_validator("file_key")
    @classmethod
    def validate_file_key(cls, value: str | None) -> str | None:
        return _safe_file_key(value)


class ProductUpdateIn(BaseModel):
    title: str | None = None
    description: str | None = None
    price_minor: int | None = Field(default=None, ge=0)
    price_stars: int | None = Field(default=None, ge=0)
    duration_days: int | None = Field(default=None, ge=1)
    neurons_per_week: float | None = Field(default=None, ge=0)
    neurons_pack: float | None = Field(default=None, ge=0, le=10_000_000)
    brand_limit: int | None = Field(default=None, ge=1)
    file_key: str | None = None
    cover_url: str | None = None
    features: list[str] | None = None
    is_active: bool | None = None
    sort_order: int | None = None

    @field_validator("file_key")
    @classmethod
    def validate_file_key(cls, value: str | None) -> str | None:
        return _safe_file_key(value)


class ExpenseCreateIn(BaseModel):
    category: str = Field(min_length=2, max_length=64)
    amount_minor: int = Field(gt=0)
    currency: str = "RUB"
    spent_at: date
    note: str = Field(default="", max_length=500)


class ExpenseOut(ORMModel):
    id: UUID
    category: str
    amount_minor: int
    currency: str
    spent_at: date
    note: str
    created_at: datetime


class SettingOut(BaseModel):
    key: str
    value: Any
    updated_at: datetime | None = None


class SettingsUpdateIn(BaseModel):
    values: dict[str, Any]


class AuditLogOut(ORMModel):
    id: UUID
    actor_id: UUID | None = None
    action: str
    entity_type: str
    entity_id: str | None = None
    payload: dict[str, Any]
    ip: str | None = None
    created_at: datetime


class TopProductOut(BaseModel):
    title: str
    revenue_minor: int
    orders_count: int


class DailyPointOut(BaseModel):
    day: str
    revenue_minor: int
    users: int


class DashboardOut(BaseModel):
    total_users: int
    new_users_30d: int
    buyers: int
    revenue_30d_minor: int
    refunds_30d_minor: int
    expenses_30d_minor: int
    ai_cost_30d_minor: int
    profit_30d_minor: int
    mrr_minor: int
    arpu_minor: int
    active_subscriptions: int
    pending_payouts: int
    open_tickets: int
    recent_orders: list[OrderOut] = []
    top_products: list[TopProductOut] = []
    daily: list[DailyPointOut] = []


# ---------------------------------------------------------------------------
# Coupons
# ---------------------------------------------------------------------------


class CouponOut(ORMModel):
    id: UUID
    code: str
    title: str
    description: str
    bonus_neurons: float
    trial_days: int | None = None
    product_id: UUID | None = None
    product_title: str | None = None
    max_uses: int
    used_count: int
    expires_at: datetime | None = None
    is_active: bool
    created_at: datetime


class CouponCreateIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    code: str = Field(min_length=3, max_length=32, pattern=r"^[A-Za-z0-9_-]+$")
    title: str = Field(min_length=2, max_length=160)
    description: str = Field(default="", max_length=1000)
    bonus_neurons: float = Field(default=0.0, ge=0, le=1_000_000)
    trial_days: int | None = Field(default=None, ge=1, le=365)
    product_id: UUID | None = None
    max_uses: int = Field(default=1, ge=1, le=100_000)
    expires_at: datetime | None = None
    is_active: bool = True


class CouponUpdateIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    code: str | None = Field(default=None, min_length=3, max_length=32, pattern=r"^[A-Za-z0-9_-]+$")
    title: str | None = Field(default=None, min_length=2, max_length=160)
    description: str | None = Field(default=None, max_length=1000)
    bonus_neurons: float | None = Field(default=None, ge=0, le=1_000_000)
    trial_days: int | None = Field(default=None, ge=1, le=365)
    product_id: UUID | None = None
    max_uses: int | None = Field(default=None, ge=1, le=100_000)
    expires_at: datetime | None = None
    is_active: bool | None = None


class CouponRedeemIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    code: str = Field(min_length=1, max_length=32)


class CouponRedeemOut(BaseModel):
    code: str
    bonus_neurons: float
    trial_applied: bool
    trial_days: int
    plan_title: str | None = None
    neurons_left: float


# ---------------------------------------------------------------------------
# Promotions
# ---------------------------------------------------------------------------


class PromotionOut(ORMModel):
    id: UUID
    title: str
    badge: str
    description: str
    cta_label: str
    cta_url: str | None = None
    coupon_code: str | None = None
    starts_at: datetime | None = None
    ends_at: datetime | None = None
    is_active: bool
    sort_order: int
    created_at: datetime


class PromotionCreateIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: str = Field(min_length=2, max_length=120)
    badge: str = Field(default="", max_length=40)
    description: str = Field(default="", max_length=500)
    cta_label: str = Field(default="", max_length=60)
    cta_url: str | None = None
    coupon_code: str | None = Field(
        default=None, max_length=32, pattern=r"^[A-Za-z0-9_-]*$"
    )
    starts_at: datetime | None = None
    ends_at: datetime | None = None
    is_active: bool = True
    sort_order: int = Field(default=0, ge=-100, le=100_000)

    @field_validator("coupon_code", mode="before")
    @classmethod
    def normalize_coupon_code(cls, value: str | None) -> str | None:
        return _normalize_coupon_code(value)

    @field_validator("cta_url")
    @classmethod
    def validate_cta_url(cls, value: str | None) -> str | None:
        return _safe_promo_url(value)


class PromotionUpdateIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: str | None = Field(default=None, min_length=2, max_length=120)
    badge: str | None = Field(default=None, max_length=40)
    description: str | None = Field(default=None, max_length=500)
    cta_label: str | None = Field(default=None, max_length=60)
    cta_url: str | None = None
    coupon_code: str | None = Field(
        default=None, max_length=32, pattern=r"^[A-Za-z0-9_-]*$"
    )
    starts_at: datetime | None = None
    ends_at: datetime | None = None
    is_active: bool | None = None
    sort_order: int | None = Field(default=None, ge=-100, le=100_000)

    @field_validator("coupon_code", mode="before")
    @classmethod
    def normalize_coupon_code(cls, value: str | None) -> str | None:
        return _normalize_coupon_code(value)

    @field_validator("cta_url")
    @classmethod
    def validate_cta_url(cls, value: str | None) -> str | None:
        return _safe_promo_url(value)


# ---------------------------------------------------------------------------
# Unit economics
# ---------------------------------------------------------------------------


class PlanEconomicsOut(BaseModel):
    plan: str
    revenue_minor: int
    orders_count: int
    neurons_spent: float
    tokens: int
    ai_cost_minor: int
    margin_minor: int
    margin_bp: int


class EconomyDayOut(BaseModel):
    day: str
    revenue_minor: int
    ai_cost_minor: int
    neurons_spent: float
    margin_minor: int


class EconomicsOut(BaseModel):
    days: int
    revenue_minor: int
    refunds_minor: int
    expenses_minor: int
    ai_cost_minor: int
    neurons_spent: float
    tokens: int
    paying_users: int
    active_users: int
    margin_minor: int
    margin_bp: int
    revenue_per_neuron: float
    cost_per_neuron: float
    plans: list[PlanEconomicsOut] = []
    daily: list[EconomyDayOut] = []


# ---------------------------------------------------------------------------
# Growth: attribution and session management
# ---------------------------------------------------------------------------


class AttributionIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    visitor_id: str = Field(min_length=8, max_length=64, pattern=r"^[A-Za-z0-9_-]+$")
    source: str = Field(default="", max_length=100)
    medium: str = Field(default="", max_length=100)
    campaign: str = Field(default="", max_length=120)
    ref: str = Field(default="", max_length=32, pattern=r"^[A-Za-z0-9_-]*$")
    path: str = Field(default="/", max_length=500)

    @field_validator("path")
    @classmethod
    def relative_path(cls, value: str) -> str:
        if not value.startswith("/") or value.startswith("//"):
            return "/"
        return value


class AttributionClaimIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    visitor_id: str = Field(min_length=8, max_length=64, pattern=r"^[A-Za-z0-9_-]+$")


class LoginLinkIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    token: str = Field(min_length=20, max_length=2048)


class SessionOut(ORMModel):
    id: UUID
    user_tg_id: int
    user_name: str
    created_at: datetime
    expires_at: datetime
    last_used_at: datetime | None = None
    revoked_at: datetime | None = None
    active: bool


class GrowthSourceOut(BaseModel):
    source: str
    visits: int
    activations: int
    conversion_bp: int


class GrowthBroadcastOut(BaseModel):
    id: UUID
    title: str
    status: str
    scheduled_at: datetime | None = None
    segment: dict[str, Any]


class GrowthOut(BaseModel):
    days: int
    visits: int
    activations: int
    conversion_bp: int
    referrals: int
    active_promotions: int
    scheduled_broadcasts: int
    sources: list[GrowthSourceOut] = []
    promotions: list[PromotionOut] = []
    schedule: list[GrowthBroadcastOut] = []
