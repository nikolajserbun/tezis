import { NextResponse } from "next/server";
import { verifyTelegramWidgetData } from "@english-saas/integrations";
import { ensureTelegramUser } from "@/lib/db";
import { createSessionForUser, requireAdminRole } from "@/lib/auth";
import { safeNext } from "@/lib/safe-next";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) return NextResponse.json({ error: "TELEGRAM_BOT_TOKEN not configured" }, { status: 503 });

  try {
    const { user: telegramUser } = verifyTelegramWidgetData(url.searchParams, token);
    const user = await ensureTelegramUser({ ...telegramUser, is_bot: false });
    if (!user || user.status !== "ACTIVE") {
      return NextResponse.json({ error: "Аккаунт деактивирован" }, { status: 403 });
    }

    const session = await createSessionForUser(user.id);
    const requested = safeNext(url.searchParams.get("next"), "");
    const destination = requested || (requireAdminRole(user.role) ? "/admin" : "/app");
    const res = NextResponse.redirect(new URL(destination, request.url));
    res.cookies.set("es_session", session.token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      expires: session.expiresAt,
      path: "/",
    });
    return res;
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Invalid Telegram login" }, { status: 401 });
  }
}
