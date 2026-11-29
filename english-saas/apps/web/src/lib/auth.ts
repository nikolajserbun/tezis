import "server-only";
import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { prisma } from "./db";
import { Role, type Role as RoleType } from "@english-saas/shared";

const SESSION_COOKIE = "es_session";
const SESSION_TTL_SEC = 60 * 60 * 24 * 30;

function secret() {
  const value = process.env.AUTH_SECRET;
  if (!value || value.length < 16) throw new Error("AUTH_SECRET is not configured");
  return new TextEncoder().encode(value);
}

function tokenHash(token: string) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export async function createSessionForUser(userId: string) {
  const expiresAt = new Date(Date.now() + SESSION_TTL_SEC * 1000);
  const token = await new SignJWT({ sub: userId })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(expiresAt)
    .setIssuer(process.env.JWT_ISSUER ?? "english-saas")
    .setAudience(process.env.JWT_AUDIENCE ?? "english-saas")
    .sign(secret());

  await prisma.session.create({
    data: { userId, tokenHash: tokenHash(token), expiresAt },
  });
  return { token, expiresAt };
}

export async function hashPassword(password: string) {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, hash: string) {
  return bcrypt.compare(password, hash);
}

export async function createSession(userId: string) {
  const { token, expiresAt } = await createSessionForUser(userId);
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    expires: expiresAt,
    path: "/",
  });
}

export async function clearSession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) {
    await prisma.session.deleteMany({ where: { tokenHash: tokenHash(token) } }).catch(() => undefined);
  }
  jar.set(SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    expires: new Date(0),
    path: "/",
  });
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
    if (!userId) return null;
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

export function hasRole(user: { role: RoleType } | null, roles: RoleType[]) {
  return !!user && roles.includes(user.role);
}

export function requireAdminRole(role: RoleType) {
  return ([Role.OWNER, Role.ADMIN, Role.CONTENT_MANAGER, Role.SUPPORT] as RoleType[]).includes(role);
}
