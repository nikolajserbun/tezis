import { NextResponse, type NextRequest } from "next/server";

function normalizeOrigin(value: string | undefined | null): string | null {
  if (!value) return null;
  try {
    return new URL(value).origin;
  } catch {
    return null;
  }
}

function allowedOrigins(): Set<string> {
  const origins = [
    normalizeOrigin(process.env.ADMIN_URL),
    normalizeOrigin(process.env.WEB_URL),
    "http://localhost:5173",
    "http://127.0.0.1:5173",
  ].filter((value): value is string => !!value);
  return new Set(origins);
}

function corsHeaders(origin: string | null): Record<string, string> {
  return {
    "Access-Control-Allow-Origin": origin ?? "null",
    "Access-Control-Allow-Credentials": "true",
    "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Admin-Client",
    "Access-Control-Max-Age": "600",
    "Vary": "Origin",
  };
}

export function middleware(request: NextRequest) {
  const origin = request.headers.get("origin");
  const allowed = allowedOrigins();
  const isAllowed = !origin || allowed.has(origin);
  const headers = corsHeaders(isAllowed ? origin : null);

  if (request.method === "OPTIONS") {
    return new NextResponse(null, { status: isAllowed ? 204 : 403, headers });
  }
  if (!isAllowed) {
    return NextResponse.json({ error: "Origin not allowed" }, { status: 403, headers });
  }

  const path = request.nextUrl.pathname;
  const isMutation = !["GET", "HEAD", "OPTIONS"].includes(request.method);
  // Only the admin API is restricted to the admin SPA. Promo redemption is a
  // regular user action from the website and Mini App, so it must stay usable.
  if (
    isMutation &&
    path.startsWith("/api/admin/") &&
    request.headers.get("x-admin-client") !== "english-saas-admin"
  ) {
    return NextResponse.json({ error: "Некорректный клиент" }, { status: 403, headers });
  }

  const response = NextResponse.next();
  for (const [key, value] of Object.entries(headers)) response.headers.set(key, value);
  return response;
}

export const config = {
  matcher: ["/api/admin/:path*", "/api/auth/login-link", "/api/auth/admin-refresh", "/api/promos/redeem"],
};
