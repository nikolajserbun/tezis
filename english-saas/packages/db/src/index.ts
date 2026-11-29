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

/** Redeems a promo code issued by the owner. Returns a Russian user-facing message. */
export async function redeemPromoCode(userId: string, rawCode: string): Promise<string> {
  const code = rawCode.trim().toUpperCase();
  if (!/^[A-Z0-9_-]{3,32}$/.test(code)) throw new Error("Некорректный промокод");

  return prisma.$transaction(async (tx) => {
    const promo = await tx.promoCode.findUnique({ where: { code } });
    if (!promo || !promo.isActive) throw new Error("Промокод не найден");
    if (promo.expiresAt && promo.expiresAt < new Date()) throw new Error("Срок действия промокода истёк");
    if (promo.usedCount >= promo.maxUses) throw new Error("Лимит использований промокода исчерпан");
    if (await tx.promoRedemption.findUnique({ where: { promoCodeId_userId: { promoCodeId: promo.id, userId } } })) {
      throw new Error("Вы уже использовали этот промокод");
    }

    if (promo.kind === "SUBSCRIPTION") {
      const active = await tx.entitlement.findMany({
        where: { userId, status: "ACTIVE", code: { in: ["START", "PRO"] }, endsAt: { gt: new Date() } },
      });
      if (active.length > 0) throw new Error("У вас уже есть активная подписка");
      const plan = await tx.plan.findUnique({ where: { code: promo.planCode ?? "START" } });
      if (!plan) throw new Error("Тариф промокода не найден");
      const start = new Date();
      const end = new Date(start.getTime() + 30 * 24 * 60 * 60 * 1000);
      const subscription = await tx.subscription.create({
        data: {
          userId,
          planId: plan.id,
          provider: "MANUAL",
          status: "ACTIVE",
          currentPeriodStart: start,
          currentPeriodEnd: end,
        },
      });
      await tx.entitlement.create({
        data: {
          userId,
          subscriptionId: subscription.id,
          code: plan.code,
          status: "ACTIVE",
          source: "MANUAL",
          startsAt: start,
          endsAt: end,
          metadata: { promoCode: code },
        },
      });
    } else {
      await tx.user.update({ where: { id: userId }, data: { neuronBonus: { increment: promo.neurons } } });
    }

    await tx.promoRedemption.create({ data: { promoCodeId: promo.id, userId } });
    await tx.promoCode.update({ where: { id: promo.id }, data: { usedCount: { increment: 1 } } });
    return promo.kind === "SUBSCRIPTION"
      ? `Промокод применён: подписка ${promo.planCode} активна 30 дней`
      : `Промокод применён: начислено ${promo.neurons} нейронов`;
  });
}

export * from "@prisma/client";

