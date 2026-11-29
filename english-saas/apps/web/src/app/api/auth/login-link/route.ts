import { NextResponse } from "next/server";
import { verifyLoginLinkToken } from "@english-saas/integrations";
import { prisma } from "@/lib/db";
import { createSessionForUser, requireAdminRole, setSessionCookies } from "@/lib/auth";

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
    if (!user || user.status !== "ACTIVE" || !requireAdminRole(user.role)) {
      return NextResponse.json({ error: "Нет доступа к админ-панели" }, { status: 403 });
    }
    if (!user.telegramAccount || user.telegramAccount.telegramId !== BigInt(payload.tg)) {
      return NextResponse.json({ error: "Ссылка привязана к другому Telegram" }, { status: 403 });
    }

    const session = await createSessionForUser(user.id);
    const res = NextResponse.json({ ok: true, redirect: "/admin" });
    setSessionCookies(res, session);
    return res;
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Некорректная ссылка" }, { status: 401 });
  }
}
