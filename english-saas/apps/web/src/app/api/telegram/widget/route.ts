import { NextResponse } from "next/server";
import { verifyTelegramWidgetData } from "@english-saas/integrations";
import { prisma } from "@/lib/db";
import { createSessionForUser, requireAdminRole } from "@/lib/auth";
import { upsertTelegramAccount } from "@/lib/telegram-link";
import { safeNext } from "@/lib/safe-next";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) return NextResponse.json({ error: "TELEGRAM_BOT_TOKEN not configured" }, { status: 503 });

  try {
    const { user } = verifyTelegramWidgetData(url.searchParams, token);
    const telegramId = BigInt(user.id);
    const account = await prisma.telegramAccount.findUnique({ where: { telegramId }, include: { user: true } });

    let accountUser = account?.user;
    if (!accountUser) {
      accountUser = await prisma.user.create({
        data: {
          name: [user.first_name, user.last_name].filter(Boolean).join(" ") || `tg_${user.id}`,
          role: "STUDENT",
          status: "ACTIVE",
          profile: { create: {} },
          streak: { create: {} },
        },
      });
    } else if (accountUser.status !== "ACTIVE") {
      return NextResponse.json({ error: "Аккаунт деактивирован" }, { status: 403 });
    }

    await upsertTelegramAccount(accountUser.id, user);

    const session = await createSessionForUser(accountUser.id);
    const requested = safeNext(url.searchParams.get("next"), "");
    const destination = requested || (requireAdminRole(accountUser.role) ? "/admin" : "/app");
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
