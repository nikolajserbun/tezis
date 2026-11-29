import crypto from "node:crypto";

/**
 * Short-lived admin login link issued by the Telegram bot.
 * Mirrors Tezis: a signed JWT-like token, but signed with the shared
 * AUTH_SECRET using HMAC-SHA256 so both bot and web can use it without
 * another dependency.
 */
export type LoginLinkPayload = {
  typ: "login_link";
  sub: string;
  tg: number;
  jti: string;
  exp: number;
};

function sign(value: string, secret: string) {
  return crypto.createHmac("sha256", secret).update(value).digest("base64url");
}

export function createLoginLinkToken(userId: string, telegramId: number, secret: string, ttlMinutes = 10) {
  const payload: LoginLinkPayload = {
    typ: "login_link",
    sub: userId,
    tg: telegramId,
    jti: crypto.randomUUID(),
    exp: Math.floor(Date.now() / 1000) + ttlMinutes * 60,
  };
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${body}.${sign(body, secret)}`;
}

export function verifyLoginLinkToken(token: string, secret: string): LoginLinkPayload {
  const parts = token.split(".");
  if (parts.length !== 2 || !parts[0] || !parts[1]) throw new Error("Некорректная ссылка для входа");

  const expected = sign(parts[0], secret);
  const actualBuffer = Buffer.from(parts[1]);
  const expectedBuffer = Buffer.from(expected);
  if (actualBuffer.length !== expectedBuffer.length || !crypto.timingSafeEqual(actualBuffer, expectedBuffer)) {
    throw new Error("Неверная подпись ссылки");
  }

  let payload: unknown;
  try {
    payload = JSON.parse(Buffer.from(parts[0], "base64url").toString("utf8"));
  } catch {
    throw new Error("Некорректная ссылка для входа");
  }

  const value = payload as Partial<LoginLinkPayload> | null;
  if (!value || value.typ !== "login_link" || !value.sub || !Number.isSafeInteger(value.tg)) {
    throw new Error("Некорректная ссылка для входа");
  }
  if (typeof value.exp !== "number" || value.exp < Math.floor(Date.now() / 1000)) {
    throw new Error("Ссылка для входа истекла");
  }
  return value as LoginLinkPayload;
}
