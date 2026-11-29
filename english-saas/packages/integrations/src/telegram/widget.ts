import crypto from "node:crypto";
import type { VerifiedTelegramUser } from "./init-data";

/**
 * Verifies data from the Telegram Login Widget.
 * Widget data is flat query params, unlike Mini App initData's JSON `user`.
 * Signature key: SHA256(bot token), per Telegram docs.
 */
export function verifyTelegramWidgetData(
  params: URLSearchParams,
  botToken: string,
  maxAgeSec = 60 * 60 * 24,
): { user: VerifiedTelegramUser; authDate: number; raw: Record<string, string> } {
  const hash = params.get("hash");
  if (!hash) throw new Error("Missing Telegram hash");

  const raw = Object.fromEntries(params.entries());
  const checkParams = new URLSearchParams(params);
  checkParams.delete("hash");
  const dataCheckString = [...checkParams.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}=${v}`)
    .join("\n");

  const secretKey = crypto.createHash("sha256").update(botToken).digest();
  const computed = crypto.createHmac("sha256", secretKey).update(dataCheckString).digest("hex");
  const hashBuf = Buffer.from(hash, "hex");
  const computedBuf = Buffer.from(computed, "hex");
  if (hashBuf.length !== computedBuf.length || !crypto.timingSafeEqual(hashBuf, computedBuf)) {
    throw new Error("Invalid Telegram widget signature");
  }

  const id = Number(params.get("id"));
  if (!Number.isSafeInteger(id)) throw new Error("Invalid Telegram user id");

  const authDate = Number(params.get("auth_date"));
  if (!Number.isFinite(authDate)) throw new Error("Invalid Telegram auth_date");
  const age = Math.floor(Date.now() / 1000) - authDate;
  if (age < -60 || age > maxAgeSec) throw new Error("Telegram auth_date expired");

  return {
    user: {
      id,
      username: params.get("username") ?? undefined,
      first_name: params.get("first_name") ?? undefined,
      last_name: params.get("last_name") ?? undefined,
      language_code: params.get("language_code") ?? undefined,
    },
    authDate,
    raw,
  };
}
