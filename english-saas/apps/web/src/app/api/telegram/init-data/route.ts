import { NextResponse } from "next/server";
import { verifyTelegramInitData } from "@english-saas/integrations";
import { ensureTelegramUser } from "@/lib/db";
import { createSessionForUser, setSessionCookies } from "@/lib/auth";

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const initData = String(body?.initData ?? "");
    const token = process.env.TELEGRAM_BOT_TOKEN;
    if (!token) return NextResponse.json({ error: "TELEGRAM_BOT_TOKEN not configured" }, { status: 503 });
    const verified = verifyTelegramInitData(initData, token);

    const user = await ensureTelegramUser(verified.user);
    if (!user || user.status !== "ACTIVE") {
      return NextResponse.json({ error: "Аккаунт деактивирован" }, { status: 403 });
    }

    const session = await createSessionForUser(user.id);
    const res = NextResponse.json({
      ok: true,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        onboardingCompleted: Boolean(user.profile?.onboardingCompletedAt),
        level: user.profile?.level ?? "A1",
        goal: user.profile?.goal ?? null,
        studyMinutesPerDay: user.profile?.studyMinutesPerDay ?? 15,
      },
    });
    setSessionCookies(res, session);
    return res;
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Invalid initData" }, { status: 401 });
  }
}
