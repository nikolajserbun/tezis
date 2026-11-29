import "server-only";
import crypto from "node:crypto";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { prisma } from "./db";

const SESSION_COOKIE = "es_session";
const REFRESH_COOKIE = "es_refresh";
const ADMIN_REFRESH_COOKIE = "es_admin_refresh";
const REFRESH_COOKIE_PATH = "/api/auth";
const ACCESS_TTL_SEC = 60 * 60 * 12;
const REFRESH_TTL_SEC = 60 * 60 * 24 * 30;

export type SessionTokens = {
  token: string;
  refreshToken: string;
  expiresAt: Date;
  refreshExpiresAt: Date;
};

export class SessionError extends Error {}

function secret() {
  const value = process.env.AUTH_SECRET;
  if (!value || value.length < 16) throw new Error("AUTH_SECRET is not configured");
  return new TextEncoder().encode(value);
}

function tokenHash(token: string) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

function cookieOptions(expires: Date, path = "/", sameSite: "lax" | "none" = "lax") {
  return {
    httpOnly: true,
    sameSite,
    secure: sameSite === "none" || process.env.NODE_ENV === "production",
    expires,
    path,
  };
}

async function issueAccessToken(userId: string, expiresAt: Date) {
  return new SignJWT({ sub: userId, typ: "access", jti: crypto.randomUUID() })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(expiresAt)
    .setIssuer(process.env.JWT_ISSUER ?? "english-saas")
    .setAudience(process.env.JWT_AUDIENCE ?? "english-saas")
    .sign(secret());
}

/** Creates an access session plus a rotating refresh token in one family. */
export async function createSessionForUser(userId: string): Promise<SessionTokens> {
  const expiresAt = new Date(Date.now() + ACCESS_TTL_SEC * 1000);
  const refreshExpiresAt = new Date(Date.now() + REFRESH_TTL_SEC * 1000);
  const token = await issueAccessToken(userId, expiresAt);
  const refreshToken = crypto.randomBytes(48).toString("base64url");
  const familyId = crypto.randomUUID();

  await prisma.$transaction([
    prisma.session.create({
      data: { userId, tokenHash: tokenHash(token), expiresAt },
    }),
    prisma.refreshSession.create({
      data: { userId, familyId, tokenHash: tokenHash(refreshToken), expiresAt: refreshExpiresAt },
    }),
  ]);

  return { token, refreshToken, expiresAt, refreshExpiresAt };
}

/** Sets both cookies from a Route Handler response (Telegram login routes). */
export function setSessionCookies(res: { cookies: { set: (name: string, value: string, options: ReturnType<typeof cookieOptions>) => void } }, tokens: SessionTokens) {
  res.cookies.set(SESSION_COOKIE, tokens.token, cookieOptions(tokens.expiresAt));
  res.cookies.set(REFRESH_COOKIE, tokens.refreshToken, cookieOptions(tokens.refreshExpiresAt, REFRESH_COOKIE_PATH));
}

type CookieSetOptions = ReturnType<typeof cookieOptions> & { maxAge?: number };

type CookieResponse = {
  cookies: {
    set: (name: string, value: string, options: CookieSetOptions) => void;
  };
};

/** Cross-site refresh cookie used only by the separate admin SPA. */
export function setAdminRefreshCookie(res: CookieResponse, tokens: SessionTokens) {
  res.cookies.set(ADMIN_REFRESH_COOKIE, tokens.refreshToken, cookieOptions(tokens.refreshExpiresAt, REFRESH_COOKIE_PATH, "none"));
}

export function clearAdminRefreshCookie(res: CookieResponse) {
  res.cookies.set(ADMIN_REFRESH_COOKIE, "", {
    httpOnly: true,
    sameSite: "none",
    secure: true,
    expires: new Date(0),
    path: REFRESH_COOKIE_PATH,
    maxAge: 0,
  });
}

export function adminRefreshTokenFromRequest(request: Request): string | null {
  const raw = request.headers.get("cookie") ?? "";
  const value = raw.match(/(?:^|;\s*)es_admin_refresh=([^;]+)/)?.[1];
  return value ? decodeURIComponent(value) : null;
}

/** Verifies a Bearer access token and returns the user id, or null. */
export async function verifyAccessToken(token: string): Promise<string | null> {
  try {
    const { payload } = await jwtVerify(token, secret(), {
      issuer: process.env.JWT_ISSUER ?? "english-saas",
      audience: process.env.JWT_AUDIENCE ?? "english-saas",
    });
    const userId = String(payload.sub ?? "");
    if (!userId || payload.typ !== "access") return null;
    const session = await prisma.session.findUnique({
      where: { tokenHash: tokenHash(token) },
      select: { expiresAt: true, userId: true },
    });
    if (!session || session.userId !== userId || session.expiresAt < new Date()) return null;
    return userId;
  } catch {
    return null;
  }
}

/** Server Action variant. */
export async function createSession(userId: string) {
  const tokens = await createSessionForUser(userId);
  const jar = await cookies();
  jar.set(SESSION_COOKIE, tokens.token, cookieOptions(tokens.expiresAt));
  jar.set(REFRESH_COOKIE, tokens.refreshToken, cookieOptions(tokens.refreshExpiresAt, REFRESH_COOKIE_PATH));
  return tokens;
}

/**
 * Rotates a refresh token. If a revoked token is replayed, the whole family is
 * revoked to detect token theft.
 */
export async function refreshSession(rawToken: string): Promise<SessionTokens> {
  const record = await prisma.refreshSession.findUnique({ where: { tokenHash: tokenHash(rawToken) } });
  if (!record) throw new SessionError("Сессия не найдена");
  if (record.revokedAt || record.expiresAt < new Date()) {
    await prisma.refreshSession.updateMany({
      where: { familyId: record.familyId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    throw new SessionError("Сессия истекла");
  }

  const expiresAt = new Date(Date.now() + ACCESS_TTL_SEC * 1000);
  const refreshExpiresAt = new Date(Date.now() + REFRESH_TTL_SEC * 1000);
  const token = await issueAccessToken(record.userId, expiresAt);
  const refreshToken = crypto.randomBytes(48).toString("base64url");

  await prisma.$transaction([
    prisma.refreshSession.update({
      where: { id: record.id },
      data: { revokedAt: new Date(), lastUsedAt: new Date() },
    }),
    prisma.refreshSession.create({
      data: {
        userId: record.userId,
        familyId: record.familyId,
        tokenHash: tokenHash(refreshToken),
        expiresAt: refreshExpiresAt,
      },
    }),
    prisma.session.create({
      data: { userId: record.userId, tokenHash: tokenHash(token), expiresAt },
    }),
  ]);

  return { token, refreshToken, expiresAt, refreshExpiresAt };
}

export async function clearSession() {
  const jar = await cookies();
  const accessToken = jar.get(SESSION_COOKIE)?.value;
  const refreshToken = jar.get(REFRESH_COOKIE)?.value;
  if (accessToken) {
    await prisma.session.deleteMany({ where: { tokenHash: tokenHash(accessToken) } }).catch(() => undefined);
  }
  if (refreshToken) {
    const record = await prisma.refreshSession.findUnique({ where: { tokenHash: tokenHash(refreshToken) } }).catch(() => null);
    if (record) {
      await prisma.refreshSession.updateMany({ where: { familyId: record.familyId, revokedAt: null }, data: { revokedAt: new Date() } }).catch(() => undefined);
    }
  }
  jar.set(SESSION_COOKIE, "", { ...cookieOptions(new Date(0)), maxAge: 0 });
  jar.set(REFRESH_COOKIE, "", { ...cookieOptions(new Date(0), REFRESH_COOKIE_PATH), maxAge: 0 });
}

export async function getCurrentUser() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret(), {
      issuer: process.env.JWT_ISSUER ?? "english-saas",
      audience: process.env.JWT_AUDIENCE ?? "english-saas",
    });
    const userId = String(payload.sub ?? "");
    if (!userId || payload.typ !== "access") return null;
    const session = await prisma.session.findUnique({
      where: { tokenHash: tokenHash(token) },
      select: { expiresAt: true, userId: true },
    });
    if (!session || session.userId !== userId || session.expiresAt < new Date()) return null;
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { profile: true, telegramAccount: true },
    });
    if (!user || user.status !== "ACTIVE") return null;
    return user;
  } catch {
    return null;
  }
}
