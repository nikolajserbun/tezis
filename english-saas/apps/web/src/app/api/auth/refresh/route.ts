import { NextResponse } from "next/server";
import { refreshSession, SessionError, setSessionCookies } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const refreshToken = request.headers.get("cookie")?.match(/(?:^|;\s*)es_refresh=([^;]+)/)?.[1];
  if (!refreshToken) return NextResponse.json({ error: "Нет сессии" }, { status: 401 });

  try {
    const tokens = await refreshSession(decodeURIComponent(refreshToken));
    const res = NextResponse.json({ ok: true });
    setSessionCookies(res, tokens);
    return res;
  } catch (e) {
    const message = e instanceof SessionError ? e.message : "Не удалось обновить сессию";
    const res = NextResponse.json({ error: message }, { status: 401 });
    res.cookies.set("es_session", "", { path: "/", maxAge: 0 });
    res.cookies.set("es_refresh", "", { path: "/api/auth", maxAge: 0 });
    return res;
  }
}
