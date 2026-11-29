import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { createTelegramLinkToken } from "@/lib/telegram-link";

export async function POST() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { token, expiresAt } = await createTelegramLinkToken(user.id);
  const botUsername = process.env.TELEGRAM_BOT_USERNAME;
  const deepLink = botUsername ? `https://t.me/${botUsername}?start=link_${token}` : null;
  return NextResponse.json({ ok: true, token, expiresAt, deepLink });
}
