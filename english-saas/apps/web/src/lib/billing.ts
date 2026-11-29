import "server-only";
import { prisma } from "./db";
import type { BillingProvider, PaymentStatus, Prisma } from "@prisma/client";

export const PLAN_FEATURES: Record<string, { lessonsPerDay: number | null; neuronsPerDay: number }> = {
  FREE: { lessonsPerDay: 1, neuronsPerDay: 0 },
  START: { lessonsPerDay: 3, neuronsPerDay: 500 },
  PRO: { lessonsPerDay: null, neuronsPerDay: 1500 },
};

export const USAGE_FEATURE = {
  LESSON: "LESSON_COMPLETED",
  NEURONS: "AI_NEURONS",
} as const;

export const COURSE_ACCESS: Record<string, "FREE" | "START" | "PRO"> = {
  A1: "FREE",
  A2: "FREE",
  B1: "START",
  B2: "START",
  C1: "PRO",
  C2: "PRO",
};

export function requiredPlanForLevel(level: string) {
  return COURSE_ACCESS[level] ?? "PRO";
}

export async function assertCourseAccess(userId: string, courseId: string) {
  const course = await prisma.course.findUnique({ where: { id: courseId }, select: { id: true, level: true, title: true } });
  if (!course) throw Object.assign(new Error("Курс не найден"), { status: 404 });
  const required = requiredPlanForLevel(course.level);
  const plan = await getUserPlanCode(userId);
  if (planRank(plan) < planRank(required)) {
    throw Object.assign(new Error(`Курс «${course.title}» доступен на тарифе ${required} и выше`), { status: 402, meta: { requiredPlan: required, planCode: plan, courseId: course.id } });
  }
  return { plan, required, course };
}

export async function getActiveEntitlements(userId: string) {
  const now = new Date();
  return prisma.entitlement.findMany({
    where: { userId, status: "ACTIVE", startsAt: { lte: now }, OR: [{ endsAt: null }, { endsAt: { gt: now } }] },
    orderBy: { createdAt: "desc" },
  });
}

export async function getUserPlanCode(userId: string) {
  const entitlements = await getActiveEntitlements(userId);
  const codes = entitlements.map((e) => e.code);
  if (codes.includes("PRO")) return "PRO";
  if (codes.includes("START")) return "START";
  return "FREE";
}

export function planRank(code: string) {
  return ({ FREE: 0, START: 1, PRO: 2 } as Record<string, number>)[code] ?? 0;
}

export async function assertMinPlan(userId: string, minCode: "START" | "PRO") {
  const plan = await getUserPlanCode(userId);
  if (planRank(plan) < planRank(minCode)) {
    const err = new Error("Требуется тариф выше");
    (err as any).status = 402;
    throw err;
  }
  return plan;
}

/** Moscow calendar day, stored as a @db.Date value for daily usage rows. */
export function moscowDay(): Date {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Moscow",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return new Date(`${get("year")}-${get("month")}-${get("day")}T00:00:00.000Z`);
}

/** Effective daily limits: plan limits from the DB plus the owner-granted bonus. */
export async function planLimits(planCode: string, userId?: string) {
  const [plan, user] = await Promise.all([
    prisma.plan.findUnique({ where: { code: planCode }, select: { limits: true } }),
    userId
      ? prisma.user.findUnique({ where: { id: userId }, select: { neuronBonus: true } })
      : Promise.resolve(null),
  ]);
  const fallback = PLAN_FEATURES[planCode] ?? PLAN_FEATURES.FREE;
  const limits = (plan?.limits ?? {}) as { lessonsPerDay?: number | null; neuronsPerDay?: number };
  return {
    lessonsPerDay: typeof limits.lessonsPerDay === "number" ? limits.lessonsPerDay : fallback.lessonsPerDay,
    neuronsPerDay:
      (typeof limits.neuronsPerDay === "number" ? limits.neuronsPerDay : fallback.neuronsPerDay) +
      (user?.neuronBonus ?? 0),
  };
}

function quotaError(message: string, meta: Record<string, unknown>) {
  return Object.assign(new Error(message), { status: 402, meta });
}

export async function getDailyUsage(userId: string, feature: string): Promise<number> {
  const result = await prisma.dailyUsage.aggregate({
    where: { userId, feature, day: moscowDay() },
    _sum: { amount: true },
  });
  return result._sum.amount ?? 0;
}

export async function getUsageSummary(userId: string) {
  const planCode = await getUserPlanCode(userId);
  const limits = await planLimits(planCode, userId);
  const [lessonsUsed, neuronsUsed] = await Promise.all([
    getDailyUsage(userId, USAGE_FEATURE.LESSON),
    getDailyUsage(userId, USAGE_FEATURE.NEURONS),
  ]);
  return {
    planCode,
    lessonsUsed,
    lessonsLimit: limits.lessonsPerDay,
    lessonsLeft: limits.lessonsPerDay === null ? null : Math.max(limits.lessonsPerDay - lessonsUsed, 0),
    neuronsUsed,
    neuronsLimit: limits.neuronsPerDay,
    neuronsLeft: Math.max(limits.neuronsPerDay - neuronsUsed, 0),
  };
}

/** Charge one newly completed lesson. Skips and repeats do not call this. */
export async function consumeLessonCompletion(userId: string) {
  const planCode = await getUserPlanCode(userId);
  const limit = (await planLimits(planCode, userId)).lessonsPerDay;
  const day = moscowDay();

  return prisma.$transaction(async (tx) => {
    const row = await tx.dailyUsage.findUnique({ where: { userId_day_feature: { userId, day, feature: USAGE_FEATURE.LESSON } } });
    const used = row?.amount ?? 0;
    if (limit !== null && used >= limit) {
      throw quotaError("Лимит уроков на сегодня исчерпан", { limit, used, planCode, feature: USAGE_FEATURE.LESSON });
    }
    await tx.dailyUsage.upsert({
      where: { userId_day_feature: { userId, day, feature: USAGE_FEATURE.LESSON } },
      create: { userId, day, feature: USAGE_FEATURE.LESSON, amount: 1 },
      update: { amount: { increment: 1 } },
    });
    return { planCode, limit, used: used + 1 };
  });
}

export async function checkNeuronQuota(userId: string) {
  const planCode = await getUserPlanCode(userId);
  const limit = (await planLimits(planCode, userId)).neuronsPerDay;
  const used = await getDailyUsage(userId, USAGE_FEATURE.NEURONS);
  if (used >= limit) {
    throw quotaError(
      limit === 0 ? "На бесплатном тарифе AI-чат недоступен. Оформите Stars-подписку." : "Лимит нейронов на сегодня исчерпан",
      { limit, used, planCode, feature: USAGE_FEATURE.NEURONS },
    );
  }
  return { planCode, limit, used, left: Math.max(limit - used, 0) };
}

/** Charge actual Neurons used, never more than the remaining daily allowance. */
export async function chargeNeurons(userId: string, amount: number) {
  const planCode = await getUserPlanCode(userId);
  const limit = (await planLimits(planCode, userId)).neuronsPerDay;
  const day = moscowDay();
  if (limit <= 0) {
    throw quotaError("На бесплатном тарифе AI-чат недоступен. Оформите Stars-подписку.", { limit, used: 0, planCode, feature: USAGE_FEATURE.NEURONS });
  }

  return prisma.$transaction(async (tx) => {
    const row = await tx.dailyUsage.findUnique({ where: { userId_day_feature: { userId, day, feature: USAGE_FEATURE.NEURONS } } });
    const used = row?.amount ?? 0;
    const left = Math.max(limit - used, 0);
    if (left <= 0) {
      throw quotaError("Лимит нейронов на сегодня исчерпан", { limit, used, planCode, feature: USAGE_FEATURE.NEURONS });
    }
    const safeAmount = Number.isFinite(amount) && amount > 0 ? amount : 0;
    const charged = Math.min(safeAmount, left);
    if (charged > 0) {
      await tx.dailyUsage.upsert({
        where: { userId_day_feature: { userId, day, feature: USAGE_FEATURE.NEURONS } },
        create: { userId, day, feature: USAGE_FEATURE.NEURONS, amount: charged },
        update: { amount: { increment: charged } },
      });
    }
    return { planCode, limit, used: used + charged, left: Math.max(left - charged, 0), charged };
  });
}

/** Retained for the unused speech API so older imports keep compiling. */
export async function assertDailyQuota(userId: string, feature: "tutor_message" | "speech_check") {
  if (feature === "tutor_message") {
    const quota = await checkNeuronQuota(userId);
    return { planCode: quota.planCode, limit: quota.limit, used: quota.used };
  }
  throw quotaError("Проверка речи недоступна", { limit: 0, used: 0, feature });
}

export async function activateSubscriptionFromPayment(args: {
  paymentId: string;
  provider: BillingProvider;
  externalPaymentId?: string;
  status: PaymentStatus;
}) {
  await prisma.$transaction(async (tx) => {
    const payment = await tx.payment.findUnique({
      where: { id: args.paymentId },
      include: { subscription: { include: { plan: true } } },
    });
    if (!payment) throw new Error("Payment not found");

    // Idempotency: if already in terminal target state with same external id, skip.
    if (payment.status === args.status && (!args.externalPaymentId || payment.externalId === args.externalPaymentId)) {
      if (args.status !== "PAID") return;
      const hasActive = await tx.entitlement.findFirst({ where: { userId: payment.userId, source: args.provider, metadata: { path: ["paymentId"], equals: payment.id } as any, status: "ACTIVE" } });
      if (hasActive) return;
    }

    const metadata = (payment.metadata ?? {}) as Record<string, any>;
    const planCode = payment.subscription?.plan?.code ?? (typeof metadata.planCode === "string" ? metadata.planCode : null);
    const plan = payment.subscription?.plan ?? (planCode ? await tx.plan.findUnique({ where: { code: planCode } }) : null);

    await tx.payment.update({
      where: { id: payment.id },
      data: {
        status: args.status,
        externalId: args.externalPaymentId ?? payment.externalId,
        paidAt: args.status === "PAID" ? payment.paidAt ?? new Date() : payment.paidAt,
      },
    });

    if (args.status === "PAID") {
      if (!plan) throw new Error("Plan not found for paid payment");
      const periodStart = new Date();
      const periodEnd = new Date(periodStart);
      periodEnd.setMonth(periodEnd.getMonth() + (plan.interval === "YEAR" ? 12 : 1));

      let subscriptionId = payment.subscriptionId;
      if (subscriptionId) {
        await tx.subscription.update({
          where: { id: subscriptionId },
          data: {
            status: "ACTIVE",
            provider: args.provider,
            externalId: args.externalPaymentId ?? payment.subscription?.externalId,
            currentPeriodStart: periodStart,
            currentPeriodEnd: periodEnd,
            canceledAt: null,
          },
        });
      } else {
        const sub = await tx.subscription.create({
          data: {
            userId: payment.userId,
            planId: plan.id,
            provider: args.provider,
            externalId: args.externalPaymentId,
            status: "ACTIVE",
            currentPeriodStart: periodStart,
            currentPeriodEnd: periodEnd,
          },
        });
        subscriptionId = sub.id;
        await tx.payment.update({ where: { id: payment.id }, data: { subscriptionId } });
      }

      await tx.entitlement.updateMany({
        where: { userId: payment.userId, code: plan.code, status: "ACTIVE", NOT: { metadata: { path: ["paymentId"], equals: payment.id } as any } },
        data: { status: "EXPIRED", endsAt: new Date() },
      });

      const existingEnt = await tx.entitlement.findFirst({
        where: { userId: payment.userId, code: plan.code, metadata: { path: ["paymentId"], equals: payment.id } as any },
      });
      if (existingEnt) {
        await tx.entitlement.update({
          where: { id: existingEnt.id },
          data: { status: "ACTIVE", subscriptionId, source: args.provider, startsAt: periodStart, endsAt: periodEnd },
        });
      } else {
        await tx.entitlement.create({
          data: {
            userId: payment.userId,
            subscriptionId,
            code: plan.code,
            status: "ACTIVE",
            source: args.provider,
            startsAt: periodStart,
            endsAt: periodEnd,
            metadata: { paymentId: payment.id, planCode: plan.code } as Prisma.InputJsonValue,
          },
        });
      }
      return;
    }

    const subStatus = args.status === "FAILED" ? "PAST_DUE" : args.status === "CANCELED" || args.status === "REFUNDED" ? "CANCELED" : null;
    if (payment.subscriptionId && subStatus) {
      await tx.subscription.update({ where: { id: payment.subscriptionId }, data: { status: subStatus, canceledAt: subStatus === "CANCELED" ? new Date() : undefined } });
      if (args.status === "CANCELED" || args.status === "REFUNDED") {
        await tx.entitlement.updateMany({ where: { subscriptionId: payment.subscriptionId, status: "ACTIVE" }, data: { status: "REVOKED", endsAt: new Date() } });
      }
    }
  });
}
