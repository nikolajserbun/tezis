import { NextResponse } from "next/server";
import { Prisma, Role } from "@prisma/client";
import { verifyLoginLinkToken } from "@english-saas/integrations";
import { prisma } from "@/lib/db";
import { createSessionForUser, setAdminRefreshCookie } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const token = String(body?.token ?? "");
    const secret = process.env.AUTH_SECRET;
    if (!secret || secret.length < 16) {
      return NextResponse.json({ error: "AUTH_SECRET is not configured" }, { status: 503 });
    }

    const payload = verifyLoginLinkToken(token, secret);
    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      include: { telegramAccount: true },
    });
    if (!user || user.status !== "ACTIVE" || user.role !== Role.OWNER) {
      return NextResponse.json({ error: "Нет доступа к админ-панели" }, { status: 403 });
    }
    if (!user.telegramAccount || user.telegramAccount.telegramId !== BigInt(payload.tg)) {
      return NextResponse.json({ error: "Ссылка привязана к другому Telegram" }, { status: 403 });
    }

    const ownerTgId = process.env.OWNER_TG_ID?.trim();
    if (!ownerTgId || !/^\d+$/.test(ownerTgId)) {
      return NextResponse.json({ error: "Владелец не настроен" }, { status: 403 });
    }
    if (user.telegramAccount.telegramId !== BigInt(ownerTgId)) {
      return NextResponse.json({ error: "Нет доступа к админ-панели" }, { status: 403 });
    }

    try {
      const used = await prisma.adminLoginTokenUse.findUnique({ where: { jti: payload.jti } });
      if (used) {
        return NextResponse.json(
          { error: "Ссылка уже использована", code: "LINK_USED" },
          { status: 409 },
        );
      }
      await prisma.adminLoginTokenUse.create({ data: { jti: payload.jti } });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        return NextResponse.json(
          { error: "Ссылка уже использована", code: "LINK_USED" },
          { status: 409 },
        );
      }
      throw error;
    }

    const session = await createSessionForUser(user.id);
    const res = NextResponse.json({
      accessToken: session.token,
      expiresAt: session.expiresAt.toISOString(),
      user: {
        id: user.id,
        role: user.role,
        name: user.name,
        telegramId: user.telegramAccount.telegramId.toString(),
      },
    });
    setAdminRefreshCookie(res, session);
    return res;
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Некорректная ссылка" },
      { status: 401 },
    );
  }
}
