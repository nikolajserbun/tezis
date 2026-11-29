import { NextResponse } from "next/server";
import {
  adminRefreshTokenFromRequest,
  clearAdminRefreshCookie,
  refreshSession,
  SessionError,
  setAdminRefreshCookie,
} from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const token = adminRefreshTokenFromRequest(request);
  if (!token) return NextResponse.json({ error: "Нет сессии" }, { status: 401 });

  try {
    const tokens = await refreshSession(token);
    const res = NextResponse.json({
      accessToken: tokens.token,
      expiresAt: tokens.expiresAt.toISOString(),
    });
    setAdminRefreshCookie(res, tokens);
    return res;
  } catch (error) {
    const res = NextResponse.json(
      { error: error instanceof SessionError ? error.message : "Не удалось обновить сессию" },
      { status: 401 },
    );
    clearAdminRefreshCookie(res);
    return res;
  }
}
