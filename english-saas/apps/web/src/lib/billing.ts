import "server-only";
import { prisma } from "./db";
import type { BillingProvider, PaymentStatus, Prisma } from "@prisma/client";

export const PLAN_FEATURES: Record<string, { aiMessagesPerDay: number; speakingChecksPerDay: number; activeCourses: number }> = {
  FREE: { aiMessagesPerDay: 10, speakingChecksPerDay: 1, activeCourses: 1 },
  START: { aiMessagesPerDay: 50, speakingChecksPerDay: 10, activeCourses: 2 },
  PRO: { aiMessagesPerDay: 200, speakingChecksPerDay: 50, activeCourses: 10 },
};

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

export async function getDailyUsage(userId: string, feature: string) {
  const since = new Date();
  since.setHours(0, 0, 0, 0);
  return prisma.aiUsageLedger.count({ where: { userId, feature, createdAt: { gte: since } } });
}

export async function assertDailyQuota(userId: string, feature: "tutor_message" | "speech_check") {
  const planCode = await getUserPlanCode(userId);
  const limits = PLAN_FEATURES[planCode] ?? PLAN_FEATURES.FREE;
  const limit = feature === "tutor_message" ? limits.aiMessagesPerDay : limits.speakingChecksPerDay;
  const used = await getDailyUsage(userId, feature);
  if (used >= limit) {
    const err = new Error(feature === "tutor_message" ? "Лимит AI-сообщений на сегодня исчерпан" : "Лимит проверок речи на сегодня исчерпан");
    (err as any).status = 402;
    (err as any).meta = { limit, used, planCode, feature };
    throw err;
  }
  return { planCode, limit, used };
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
