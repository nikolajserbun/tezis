"""add refresh sessions and first-touch growth attribution

Revision ID: c9d4e7f1a3b8
Revises: b7e1c4a9d2f6
Create Date: 2026-11-29 18:00:00.000000

"""
from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "c9d4e7f1a3b8"
down_revision: str | None = "b7e1c4a9d2f6"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

TABLES = ("refresh_sessions", "attributions")


def _rls(enabled: bool) -> None:
    """Supabase keeps new tables private by default; SQLite has no RLS."""
    if op.get_bind().dialect.name != "postgresql":
        return
    for table in TABLES:
        action = "ENABLE" if enabled else "DISABLE"
        op.execute(f"ALTER TABLE {table} {action} ROW LEVEL SECURITY")


def upgrade() -> None:
    op.create_table(
        "refresh_sessions",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("family_id", sa.Uuid(), nullable=False),
        sa.Column("token_hash", sa.String(length=64), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("revoked_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("last_used_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("token_hash"),
    )
    with op.batch_alter_table("refresh_sessions", schema=None) as batch_op:
        batch_op.create_index("ix_refresh_sessions_user", ["user_id"])
        batch_op.create_index("ix_refresh_sessions_family", ["family_id"])

    op.create_table(
        "attributions",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("visitor_id", sa.String(length=64), nullable=False),
        sa.Column("source", sa.String(length=100), nullable=False, server_default=sa.text("''")),
        sa.Column("medium", sa.String(length=100), nullable=False, server_default=sa.text("''")),
        sa.Column("campaign", sa.String(length=120), nullable=False, server_default=sa.text("''")),
        sa.Column("ref_code", sa.String(length=32), nullable=False, server_default=sa.text("''")),
        sa.Column("path", sa.String(length=500), nullable=False, server_default=sa.text("'/'")),
        sa.Column("user_id", sa.Uuid(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("activated_at", sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("visitor_id"),
    )
    with op.batch_alter_table("attributions", schema=None) as batch_op:
        batch_op.create_index("ix_attributions_created", ["created_at"])
        batch_op.create_index("ix_attributions_user", ["user_id"])

    _rls(True)


def downgrade() -> None:
    _rls(False)
    with op.batch_alter_table("attributions", schema=None) as batch_op:
        batch_op.drop_index("ix_attributions_user")
        batch_op.drop_index("ix_attributions_created")
    op.drop_table("attributions")
    with op.batch_alter_table("refresh_sessions", schema=None) as batch_op:
        batch_op.drop_index("ix_refresh_sessions_family")
        batch_op.drop_index("ix_refresh_sessions_user")
    op.drop_table("refresh_sessions")
