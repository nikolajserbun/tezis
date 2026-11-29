import crypto from "node:crypto";
import { telegramInitDataSchema } from "@english-saas/shared";

export interface VerifiedTelegramUser {
  id: number;
  username?: string;
  first_name?: string;
  last_name?: string;
  language_code?: string;
  is_premium?: boolean;
}

export function verifyTelegramInitData(initData: string, botToken: string, maxAgeSec = 60 * 60 * 24): {
  user: VerifiedTelegramUser;
  authDate: number;
  raw: Record<string, string>;
} {
  const params = new URLSearchParams(initData);
  const raw = Object.fromEntries(params.entries());
  const parsed = telegramInitDataSchema.safeParse(raw);
  if (!parsed.success) throw new Error("Invalid Telegram initData shape");

  const hash = params.get("hash");
  if (!hash) throw new Error("Missing Telegram hash");
  params.delete("hash");

  const dataCheckString = [...params.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}=${v}`)
    .join("\n");

  const secretKey = crypto.createHmac("sha256", "WebAppData").update(botToken).digest();
  const computed = crypto.createHmac("sha256", secretKey).update(dataCheckString).digest("hex");
  const hashBuf = Buffer.from(hash, "hex");
  const computedBuf = Buffer.from(computed, "hex");
  if (hashBuf.length !== computedBuf.length || !crypto.timingSafeEqual(hashBuf, computedBuf)) {
    throw new Error("Invalid Telegram initData signature");
  }

  const authDate = Number(params.get("auth_date"));
  if (!Number.isFinite(authDate)) throw new Error("Invalid Telegram auth_date");
  const age = Math.floor(Date.now() / 1000) - authDate;
  if (age < -60 || age > maxAgeSec) throw new Error("Telegram initData expired");

  const userRaw = params.get("user");
  if (!userRaw) throw new Error("Missing Telegram user");
  const user = JSON.parse(userRaw) as VerifiedTelegramUser;
  if (!user?.id) throw new Error("Invalid Telegram user");

  return { user, authDate, raw };
}
