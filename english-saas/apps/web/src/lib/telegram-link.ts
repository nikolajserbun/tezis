import "server-only";
import crypto from "node:crypto";
import { prisma } from "./db";

export function hashToken(token: string) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export async function createTelegramLinkToken(userId: string, ttlMinutes = 15) {
  const token = crypto.randomBytes(24).toString("hex");
  const expiresAt = new Date(Date.now() + ttlMinutes * 60 * 1000);
  await prisma.telegramLinkToken.create({
    data: { userId, tokenHash: hashToken(token), expiresAt },
  });
  return { token, expiresAt };
}

export async function consumeTelegramLinkToken(token: string) {
  const tokenHash = hashToken(token);
  const record = await prisma.telegramLinkToken.findUnique({ where: { tokenHash }, include: { user: true } });
  if (!record) throw new Error("Ссылка недействительна");
  if (record.usedAt) throw new Error("Ссылка уже использована");
  if (record.expiresAt < new Date()) throw new Error("Ссылка истекла");
  await prisma.telegramLinkToken.update({ where: { id: record.id }, data: { usedAt: new Date() } });
  return record.user;
}

export async function upsertTelegramAccount(userId: string, tg: { id: number; username?: string; first_name?: string; last_name?: string; language_code?: string }) {
  const existing = await prisma.telegramAccount.findUnique({ where: { telegramId: BigInt(tg.id) } });
  if (existing && existing.userId !== userId) {
    throw new Error("Этот Telegram уже привязан к другому аккаунту");
  }
  return prisma.telegramAccount.upsert({
    where: { userId },
    update: {
      telegramId: BigInt(tg.id),
      username: tg.username,
      firstName: tg.first_name,
      lastName: tg.last_name,
      languageCode: tg.language_code,
      lastAuthAt: new Date(),
    },
    create: {
      userId,
      telegramId: BigInt(tg.id),
      username: tg.username,
      firstName: tg.first_name,
      lastName: tg.last_name,
      languageCode: tg.language_code,
      lastAuthAt: new Date(),
    },
  });
}
