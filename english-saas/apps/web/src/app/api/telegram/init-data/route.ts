import { NextResponse } from "next/server";
import { verifyTelegramInitData } from "@english-saas/integrations";
import { prisma } from "@/lib/db";
import { createSessionForUser } from "@/lib/auth";
import { upsertTelegramAccount } from "@/lib/telegram-link";

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const initData = String(body?.initData ?? "");
    const token = process.env.TELEGRAM_BOT_TOKEN;
    if (!token) return NextResponse.json({ error: "TELEGRAM_BOT_TOKEN not configured" }, { status: 503 });
    const verified = verifyTelegramInitData(initData, token);

    let telegramAccount = await prisma.telegramAccount.findUnique({ where: { telegramId: BigInt(verified.user.id) } });
    let user;
    if (telegramAccount) {
      const tgName = [verified.user.first_name, verified.user.last_name].filter(Boolean).join(" ") || undefined;
      user = await prisma.user.update({
        where: { id: telegramAccount.userId },
        data: tgName ? { name: tgName } : {},
        include: { profile: true },
      });
      await upsertTelegramAccount(user.id, verified.user);
    } else {
      user = await prisma.user.create({
        data: {
          name: [verified.user.first_name, verified.user.last_name].filter(Boolean).join(" ") || `tg_${verified.user.id}`,
          role: "STUDENT",
          status: "ACTIVE",
          profile: { create: {} },
          streak: { create: {} },
        },
        include: { profile: true },
      });
      await upsertTelegramAccount(user.id, verified.user);
    }

    const session = await createSessionForUser(user.id);
    const res = NextResponse.json({ ok: true, user: { id: user.id, name: user.name, role: user.role } });
    res.cookies.set("es_session", session.token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      expires: session.expiresAt,
      path: "/",
    });
    return res;
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Invalid initData" }, { status: 401 });
  }
}
