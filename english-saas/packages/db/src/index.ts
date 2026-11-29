import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;

export type TelegramIdentity = {
  id: number;
  username?: string | null;
  first_name?: string | null;
  last_name?: string | null;
  language_code?: string | null;
  is_bot?: boolean | null;
  is_premium?: boolean | null;
  photo_url?: string | null;
};

function displayName(tg: TelegramIdentity, fallback?: string | null) {
  return [tg.first_name, tg.last_name].filter(Boolean).join(" ") || fallback || `tg_${tg.id}`;
}

/** Mirrors Tezis: OWNER_TG_ID is promoted to OWNER on first authenticated login. */
function roleForTelegramUser(tg: TelegramIdentity) {
  const raw = process.env.OWNER_TG_ID;
  if (!raw) return null;
  const ownerId = Number(raw);
  return Number.isSafeInteger(ownerId) && ownerId === tg.id ? ("OWNER" as const) : null;
}

function accountData(tg: TelegramIdentity) {
  return {
    telegramId: BigInt(tg.id),
    username: tg.username ?? null,
    firstName: tg.first_name ?? null,
    lastName: tg.last_name ?? null,
    languageCode: tg.language_code ?? null,
    isBot: Boolean(tg.is_bot),
    lastAuthAt: new Date(),
  };
}

/**
 * Idempotently creates or refreshes a user for a Telegram identity.
 * Used by both the bot webhook and Mini App auth so the first /start or
 * the first Mini App open is enough to get a full account.
 */
export async function ensureTelegramUser(tg: TelegramIdentity) {
  const telegramId = BigInt(tg.id);
  const existing = await prisma.telegramAccount.findUnique({
    where: { telegramId },
    include: { user: true },
  });

  if (existing) {
    // Keep a name the user may have changed in the profile; only fill it in
    // when it was missing (e.g. an older account created without TG data).
    const name = existing.user.name || displayName(tg);
    const promotedRole = roleForTelegramUser(tg);
    await prisma.$transaction([
      prisma.user.update({
        where: { id: existing.userId },
        data: { name, ...(promotedRole ? { role: promotedRole } : {}) },
      }),
      prisma.telegramAccount.update({ where: { telegramId }, data: accountData(tg) }),
    ]);
    return prisma.user.findUnique({ where: { id: existing.userId }, include: { profile: true } });
  }

  try {
    const created = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          name: displayName(tg),
          role: roleForTelegramUser(tg) ?? "STUDENT",
          status: "ACTIVE",
          profile: { create: {} },
          streak: { create: {} },
        },
      });
      await tx.telegramAccount.create({ data: { userId: user.id, ...accountData(tg) } });
      return user;
    });
    return prisma.user.findUnique({ where: { id: created.id }, include: { profile: true } });
  } catch (error) {
    // Concurrent bot/Mini App requests may race to create the same identity.
    if ((error as { code?: string })?.code === "P2002") {
      const raced = await prisma.telegramAccount.findUnique({ where: { telegramId } });
      if (raced) return ensureTelegramUser(tg);
    }
    throw error;
  }
}

export * from "@prisma/client";

