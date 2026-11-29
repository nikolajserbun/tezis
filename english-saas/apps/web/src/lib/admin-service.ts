import "server-only";
import { Prisma } from "@prisma/client";
import {
  adminExercisePatchSchema,
  adminExpenseCreateSchema,
  adminPlanPatchSchema,
  adminPromoCreateSchema,
  adminPromoPatchSchema,
  adminUserPatchSchema,
  promoRedeemSchema,
  type AdminAuditDto,
  type AdminCourseDto,
  type AdminExpenseDto,
  type AdminFinanceDto,
  type AdminOverviewDto,
  type AdminPlanDto,
  type AdminPromoDto,
  type AdminSubscriptionDto,
  type AdminUserDto,
  type PromoKind,
} from "@english-saas/shared";
import { prisma } from "./db";
import { moscowDay, USAGE_FEATURE } from "./billing";
import type { AdminActor } from "./admin-auth";

type StatusError = Error & { status: number };

function fail(message: string, status = 400): never {
  throw Object.assign(new Error(message), { status }) as StatusError;
}

function json(value: unknown): Prisma.InputJsonValue {
  return value as Prisma.InputJsonValue;
}

function iso(value: Date | null | undefined): string | null {
  return value ? value.toISOString() : null;
}

function planCodeFromEntitlements(codes: string[]): "FREE" | "START" | "PRO" {
  if (codes.includes("PRO")) return "PRO";
  if (codes.includes("START")) return "START";
  return "FREE";
}

function daysAgo(days: number): Date {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000);
}

/** Stars payments store XTR units; finance reports everything in RUB minor units. */
function paymentRevenueMinor(payment: { amountMinor: number; currency: string; metadata: unknown }): number {
  if (payment.currency !== "XTR") return payment.amountMinor;
  const metadata = (payment.metadata ?? {}) as Record<string, unknown>;
  const stars = Number(metadata.stars ?? payment.amountMinor);
  return Number.isFinite(stars) ? Math.round(stars * 130) : payment.amountMinor;
}

async function planDto(plan: {
  id: string;
  code: string;
  name: string;
  description: string | null;
  priceMinor: number;
  currency: string;
  interval: string;
  isActive: boolean;
  features: unknown;
  limits: unknown;
}): Promise<AdminPlanDto> {
  const limits = plan.limits as { lessonsPerDay?: number | null; neuronsPerDay?: number };
  return {
    id: plan.id,
    code: plan.code,
    name: plan.name,
    description: plan.description,
    priceMinor: plan.priceMinor,
    currency: plan.currency,
    interval: plan.interval,
    isActive: plan.isActive,
    features: Array.isArray(plan.features) ? plan.features.filter((item): item is string => typeof item === "string") : [],
    limits: {
      lessonsPerDay: typeof limits.lessonsPerDay === "number" ? limits.lessonsPerDay : null,
      neuronsPerDay: typeof limits.neuronsPerDay === "number" ? limits.neuronsPerDay : 0,
    },
  };
}

export async function getOverview(): Promise<AdminOverviewDto> {
  const since = daysAgo(30);
  const [users, activeSubscriptions, paid, refunds, expenses, lessonsCompleted, aiUsage] = await Promise.all([
    prisma.user.count(),
    prisma.subscription.count({ where: { status: "ACTIVE" } }),
    prisma.payment.findMany({ where: { status: "PAID", paidAt: { gte: since } }, select: { amountMinor: true, currency: true, metadata: true } }),
    prisma.payment.findMany({ where: { status: "REFUNDED", paidAt: { gte: since } }, select: { amountMinor: true, currency: true, metadata: true } }),
    prisma.expense.aggregate({ where: { spentAt: { gte: since } }, _sum: { amountMinor: true } }),
    prisma.lessonProgress.count({ where: { status: "COMPLETED" } }),
    prisma.aiUsageLedger.aggregate({ where: { createdAt: { gte: since } }, _sum: { units: true } }),
  ]);

  return {
    users,
    activeSubscriptions,
    revenue30dMinor: paid.reduce((sum, row) => sum + paymentRevenueMinor(row), 0) - refunds.reduce((sum, row) => sum + paymentRevenueMinor(row), 0),
    expenses30dMinor: expenses._sum.amountMinor ?? 0,
    lessonsCompleted,
    aiNeurons30d: aiUsage._sum.units ?? 0,
  };
}

export async function listUsers(query: string, limit: number, offset: number): Promise<{ items: AdminUserDto[]; total: number }> {
  const q = query.trim();
  const numeric = /^\d+$/.test(q) ? BigInt(q) : null;
  const where: Prisma.UserWhereInput = q
    ? {
        OR: [
          { email: { contains: q, mode: "insensitive" } },
          { name: { contains: q, mode: "insensitive" } },
          ...(numeric !== null ? [{ telegramAccount: { telegramId: numeric } }] : []),
        ],
      }
    : {};

  const [rows, total] = await Promise.all([
    prisma.user.findMany({
      where,
      include: {
        telegramAccount: true,
        entitlements: { where: { status: "ACTIVE" }, select: { code: true } },
        subscriptions: { where: { status: "ACTIVE" }, orderBy: { createdAt: "desc" }, take: 1 },
      },
      orderBy: { createdAt: "desc" },
      take: limit,
      skip: offset,
    }),
    prisma.user.count({ where }),
  ]);

  const day = moscowDay();
  const items = await Promise.all(
    rows.map(async (user) => {
      const [lessonsCompleted, neuronsUsed] = await Promise.all([
        prisma.lessonProgress.count({ where: { userId: user.id, status: "COMPLETED" } }),
        prisma.dailyUsage.findUnique({
          where: { userId_day_feature: { userId: user.id, day, feature: USAGE_FEATURE.NEURONS } },
          select: { amount: true },
        }),
      ]);
      const dto: AdminUserDto = {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        status: user.status,
        telegramId: user.telegramAccount?.telegramId.toString() ?? null,
        telegramUsername: user.telegramAccount?.username ?? null,
        planCode: planCodeFromEntitlements(user.entitlements.map((item) => item.code)),
        subscriptionStatus: user.subscriptions[0]?.status ?? null,
        neuronBonus: user.neuronBonus,
        lessonsCompleted,
        neuronsUsedToday: neuronsUsed?.amount ?? 0,
        createdAt: user.createdAt.toISOString(),
      };
      return dto;
    }),
  );

  return { items, total };
}

async function grantPlan(userId: string, planCode: "FREE" | "START" | "PRO") {
  const now = new Date();
  await prisma.$transaction(async (tx) => {
    await tx.entitlement.updateMany({
      where: { userId, status: "ACTIVE" },
      data: { status: "REVOKED", endsAt: now },
    });
    await tx.subscription.updateMany({
      where: { userId, status: "ACTIVE" },
      data: { status: "CANCELED", cancelAtPeriodEnd: false, canceledAt: now },
    });
    if (planCode === "FREE") return;
    const plan = await tx.plan.findUnique({ where: { code: planCode } });
    if (!plan || !plan.isActive) fail(`Тариф ${planCode} недоступен`, 404);
    const subscription = await tx.subscription.create({
      data: {
        userId,
        planId: plan.id,
        provider: "MANUAL",
        status: "ACTIVE",
        currentPeriodStart: now,
        currentPeriodEnd: new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000),
      },
    });
    await tx.entitlement.create({
      data: {
        userId,
        subscriptionId: subscription.id,
        code: planCode,
        status: "ACTIVE",
        source: "MANUAL",
        startsAt: now,
        endsAt: new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000),
      },
    });
  });
}

export async function updateUser(id: string, input: unknown, actor: AdminActor) {
  const patch = adminUserPatchSchema.parse(input);
  const user = await prisma.user.findUnique({ where: { id } });
  if (!user) fail("Пользователь не найден", 404);
  if (user.role === "OWNER" && patch.status === "BLOCKED") fail("Нельзя заблокировать владельца", 400);

  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id },
      data: {
        ...(patch.status ? { status: patch.status as Prisma.UserUpdateInput["status"] } : {}),
        ...(patch.neuronBonus !== undefined ? { neuronBonus: patch.neuronBonus } : {}),
      },
    });
    if (patch.status === "BLOCKED") {
      await tx.session.deleteMany({ where: { userId: id } });
      await tx.refreshSession.updateMany({ where: { userId: id, revokedAt: null }, data: { revokedAt: new Date() } });
    }
  });

  if (patch.planCode) await grantPlan(id, patch.planCode);
  await prisma.auditLog.create({
    data: { actorId: actor.id, action: "USER_UPDATE", targetType: "USER", targetId: id, diff: json(patch) },
  });
  return { ok: true };
}

function promoDto(row: {
  id: string;
  code: string;
  kind: string;
  planCode: string | null;
  neurons: number;
  maxUses: number;
  usedCount: number;
  isActive: boolean;
  expiresAt: Date | null;
  createdAt: Date;
}): AdminPromoDto {
  return {
    id: row.id,
    code: row.code,
    kind: row.kind as PromoKind,
    planCode: row.planCode,
    neurons: row.neurons,
    maxUses: row.maxUses,
    usedCount: row.usedCount,
    isActive: row.isActive,
    expiresAt: iso(row.expiresAt),
    createdAt: row.createdAt.toISOString(),
  };
}

export async function listPromos(): Promise<AdminPromoDto[]> {
  const rows = await prisma.promoCode.findMany({ orderBy: { createdAt: "desc" }, take: 200 });
  return rows.map(promoDto);
}

export async function createPromo(input: unknown, actor: AdminActor): Promise<AdminPromoDto> {
  const data = adminPromoCreateSchema.parse(input);
  const code = data.code.toUpperCase();
  const row = await prisma.promoCode.create({
    data: {
      code,
      kind: data.kind,
      planCode: data.kind === "SUBSCRIPTION" ? data.planCode : null,
      neurons: data.kind === "NEURONS" ? data.neurons ?? 0 : 0,
      maxUses: data.maxUses,
      expiresAt: data.expiresAt ? new Date(data.expiresAt) : null,
    },
  });
  await prisma.auditLog.create({
    data: { actorId: actor.id, action: "PROMO_CREATE", targetType: "PROMO", targetId: row.id, diff: json(data) },
  });
  return promoDto(row);
}

export async function patchPromo(id: string, input: unknown, actor: AdminActor): Promise<AdminPromoDto> {
  const data = adminPromoPatchSchema.parse(input);
  const row = await prisma.promoCode.update({
    where: { id },
    data: {
      ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
      ...(data.maxUses !== undefined ? { maxUses: data.maxUses } : {}),
      ...(data.expiresAt !== undefined ? { expiresAt: data.expiresAt ? new Date(data.expiresAt) : null } : {}),
    },
  });
  await prisma.auditLog.create({
    data: { actorId: actor.id, action: "PROMO_UPDATE", targetType: "PROMO", targetId: id, diff: json(data) },
  });
  return promoDto(row);
}

export async function archivePromo(id: string, actor: AdminActor) {
  await prisma.promoCode.update({ where: { id }, data: { isActive: false } });
  await prisma.auditLog.create({
    data: { actorId: actor.id, action: "PROMO_ARCHIVE", targetType: "PROMO", targetId: id, diff: json({ isActive: false }) },
  });
  return { ok: true };
}

export async function redeemPromo(userId: string, input: unknown): Promise<{ message: string }> {
  const { code } = promoRedeemSchema.parse(input);
  const normalized = code.toUpperCase();

  const result = await prisma.$transaction(async (tx) => {
    const promo = await tx.promoCode.findUnique({ where: { code: normalized } });
    if (!promo || !promo.isActive) fail("Промокод не найден", 404);
    if (promo.expiresAt && promo.expiresAt < new Date()) fail("Срок действия промокода истёк", 400);
    if (promo.usedCount >= promo.maxUses) fail("Лимит использований исчерпан", 400);
    const existing = await tx.promoRedemption.findUnique({
      where: { promoCodeId_userId: { promoCodeId: promo.id, userId } },
    });
    if (existing) fail("Вы уже использовали этот промокод", 400);

    if (promo.kind === "SUBSCRIPTION") {
      const active = await tx.entitlement.findMany({
        where: { userId, status: "ACTIVE", code: { in: ["START", "PRO"] }, endsAt: { gt: new Date() } },
      });
      if (active.length > 0) fail("У вас уже есть активная подписка", 400);
      const plan = await tx.plan.findUnique({ where: { code: promo.planCode ?? "START" } });
      if (!plan) fail("Тариф промокода не найден", 404);
      const now = new Date();
      const endsAt = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
      const subscription = await tx.subscription.create({
        data: {
          userId,
          planId: plan.id,
          provider: "MANUAL",
          status: "ACTIVE",
          currentPeriodStart: now,
          currentPeriodEnd: endsAt,
        },
      });
      await tx.entitlement.create({
        data: {
          userId,
          subscriptionId: subscription.id,
          code: promo.planCode ?? "START",
          status: "ACTIVE",
          source: "MANUAL",
          startsAt: now,
          endsAt,
          metadata: { promoCode: normalized } as Prisma.InputJsonValue,
        },
      });
    } else {
      await tx.user.update({ where: { id: userId }, data: { neuronBonus: { increment: promo.neurons } } });
    }

    await tx.promoRedemption.create({ data: { promoCodeId: promo.id, userId } });
    await tx.promoCode.update({ where: { id: promo.id }, data: { usedCount: { increment: 1 } } });
    return promo.kind === "SUBSCRIPTION"
      ? `Подписка ${promo.planCode} активирована на 30 дней`
      : `Начислено ${promo.neurons} нейронов`;
  });

  return { message: result };
}

export async function listPlans(): Promise<AdminPlanDto[]> {
  const rows = await prisma.plan.findMany({ orderBy: { createdAt: "asc" } });
  return Promise.all(rows.map(planDto));
}

export async function createPlan(input: unknown, actor: AdminActor): Promise<AdminPlanDto> {
  const body = input as Record<string, unknown>;
  const code = String(body.code ?? "").trim().toUpperCase();
  if (!/^[A-Z0-9_-]{2,32}$/.test(code)) fail("Некорректный код тарифа", 422);
  const exists = await prisma.plan.findUnique({ where: { code } });
  if (exists) fail("Такой код уже существует", 409);
  const parsed = adminPlanPatchSchema.parse({
    name: body.name,
    description: body.description ?? null,
    priceMinor: body.priceMinor,
    isActive: body.isActive ?? true,
    features: body.features,
    limits: body.limits,
  });
  if (!parsed.name || parsed.priceMinor === undefined || !parsed.limits) fail("Заполните название, цену и лимиты", 422);
  const row = await prisma.plan.create({
    data: {
      code,
      name: parsed.name,
      description: parsed.description ?? null,
      priceMinor: parsed.priceMinor,
      currency: "RUB",
      interval: (body.interval === "YEAR" ? "YEAR" : "MONTH") as Prisma.PlanCreateInput["interval"],
      isActive: parsed.isActive ?? true,
      features: json(parsed.features ?? []),
      limits: json(parsed.limits),
    },
  });
  await prisma.auditLog.create({
    data: { actorId: actor.id, action: "PLAN_CREATE", targetType: "PLAN", targetId: row.id, diff: json({ code, ...parsed }) },
  });
  return planDto(row);
}

export async function patchPlan(id: string, input: unknown, actor: AdminActor): Promise<AdminPlanDto> {
  const current = await prisma.plan.findUnique({ where: { id } });
  if (!current) fail("Тариф не найден", 404);
  const data = adminPlanPatchSchema.parse(input);
  if (["FREE", "START", "PRO"].includes(current.code) && data.priceMinor !== undefined && current.code === "FREE" && data.priceMinor !== 0) {
    fail("Бесплатный тариф не может иметь цену", 400);
  }
  const row = await prisma.plan.update({
    where: { id },
    data: {
      ...(data.name !== undefined ? { name: data.name } : {}),
      ...(data.description !== undefined ? { description: data.description } : {}),
      ...(data.priceMinor !== undefined ? { priceMinor: data.priceMinor } : {}),
      ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
      ...(data.features !== undefined ? { features: json(data.features) } : {}),
      ...(data.limits !== undefined ? { limits: json(data.limits) } : {}),
    },
  });
  await prisma.auditLog.create({
    data: { actorId: actor.id, action: "PLAN_UPDATE", targetType: "PLAN", targetId: id, diff: json(data) },
  });
  return planDto(row);
}

export async function archivePlan(id: string, actor: AdminActor) {
  const plan = await prisma.plan.findUnique({ where: { id } });
  if (!plan) fail("Тариф не найден", 404);
  if (["FREE", "START", "PRO"].includes(plan.code)) fail("Системный тариф нельзя удалить", 400);
  await prisma.plan.update({ where: { id }, data: { isActive: false } });
  await prisma.auditLog.create({
    data: { actorId: actor.id, action: "PLAN_ARCHIVE", targetType: "PLAN", targetId: id, diff: json({ isActive: false }) },
  });
  return { ok: true };
}

export async function listSubscriptions(): Promise<AdminSubscriptionDto[]> {
  const rows = await prisma.subscription.findMany({
    include: { user: { include: { telegramAccount: true } }, plan: true },
    orderBy: { createdAt: "desc" },
    take: 200,
  });
  return rows.map((row) => ({
    id: row.id,
    userEmail: row.user.email,
    telegramId: row.user.telegramAccount?.telegramId.toString() ?? null,
    planCode: row.plan.code,
    planName: row.plan.name,
    status: row.status,
    provider: row.provider,
    startedAt: iso(row.currentPeriodStart),
    endsAt: iso(row.currentPeriodEnd),
  }));
}

export async function cancelSubscription(id: string, actor: AdminActor) {
  const now = new Date();
  await prisma.$transaction([
    prisma.subscription.update({
      where: { id },
      data: { status: "CANCELED", cancelAtPeriodEnd: false, canceledAt: now },
    }),
    prisma.entitlement.updateMany({
      where: { subscriptionId: id, status: "ACTIVE" },
      data: { status: "REVOKED", endsAt: now },
    }),
  ]);
  await prisma.auditLog.create({
    data: { actorId: actor.id, action: "SUBSCRIPTION_CANCEL", targetType: "SUBSCRIPTION", targetId: id, diff: json({ canceledAt: now.toISOString() }) },
  });
  return { ok: true };
}

export async function listExpenses(): Promise<AdminExpenseDto[]> {
  const rows = await prisma.expense.findMany({ where: { isActive: true }, orderBy: { spentAt: "desc" }, take: 200 });
  return rows.map((row) => ({
    id: row.id,
    amountMinor: row.amountMinor,
    category: row.category,
    note: row.note,
    spentAt: row.spentAt.toISOString(),
    isActive: row.isActive,
  }));
}

export async function createExpense(input: unknown, actor: AdminActor): Promise<AdminExpenseDto> {
  const data = adminExpenseCreateSchema.parse(input);
  const row = await prisma.expense.create({
    data: {
      amountMinor: Math.round(data.amount),
      category: data.category.trim(),
      note: data.note?.trim() || null,
      spentAt: data.spentAt ? new Date(data.spentAt) : new Date(),
    },
  });
  await prisma.auditLog.create({
    data: { actorId: actor.id, action: "EXPENSE_CREATE", targetType: "EXPENSE", targetId: row.id, diff: json(data) },
  });
  return { id: row.id, amountMinor: row.amountMinor, category: row.category, note: row.note, spentAt: row.spentAt.toISOString(), isActive: row.isActive };
}

export async function archiveExpense(id: string, actor: AdminActor) {
  await prisma.expense.update({ where: { id }, data: { isActive: false } });
  await prisma.auditLog.create({
    data: { actorId: actor.id, action: "EXPENSE_ARCHIVE", targetType: "EXPENSE", targetId: id, diff: json({ isActive: false }) },
  });
  return { ok: true };
}

export async function getFinance(days: number): Promise<AdminFinanceDto> {
  const since = daysAgo(days);
  const [paid, refunds, expenses, aiUsage, expensesList] = await Promise.all([
    prisma.payment.findMany({ where: { status: "PAID", paidAt: { gte: since } }, include: { subscription: { include: { plan: true } } } }),
    prisma.payment.findMany({ where: { status: "REFUNDED", paidAt: { gte: since } }, select: { amountMinor: true, currency: true, metadata: true } }),
    prisma.expense.aggregate({ where: { spentAt: { gte: since }, isActive: true }, _sum: { amountMinor: true } }),
    prisma.aiUsageLedger.findMany({ where: { createdAt: { gte: since } }, select: { units: true, createdAt: true } }),
    prisma.expense.findMany({ where: { isActive: true }, orderBy: { spentAt: "desc" }, take: 20 }),
  ]);

  const revenueMinor = paid.reduce((sum, payment) => sum + paymentRevenueMinor(payment), 0);
  const refundsMinor = refunds.reduce((sum, payment) => sum + paymentRevenueMinor(payment), 0);
  const expensesMinor = expenses._sum.amountMinor ?? 0;
  const costPerNeuronMinor = Number(process.env.AI_COST_PER_NEURON_MINOR ?? 5);
  const aiCostMinor = aiUsage.reduce((sum, row) => sum + row.units * costPerNeuronMinor, 0);

  const byPlanMap = new Map<string, { code: string; revenueMinor: number; payments: number }>();
  for (const payment of paid) {
    const code = payment.subscription?.plan.code ?? "MANUAL";
    const entry = byPlanMap.get(code) ?? { code, revenueMinor: 0, payments: 0 };
    entry.revenueMinor += paymentRevenueMinor(payment);
    entry.payments += 1;
    byPlanMap.set(code, entry);
  }

  const dayMap = new Map<string, { day: string; revenueMinor: number; expensesMinor: number; neurons: number }>();
  const key = (date: Date) => date.toISOString().slice(0, 10);
  for (const payment of paid) {
    const day = key(payment.paidAt ?? payment.createdAt);
    const entry = dayMap.get(day) ?? { day, revenueMinor: 0, expensesMinor: 0, neurons: 0 };
    entry.revenueMinor += paymentRevenueMinor(payment);
    dayMap.set(day, entry);
  }
  for (const row of aiUsage) {
    const day = key(row.createdAt);
    const entry = dayMap.get(day) ?? { day, revenueMinor: 0, expensesMinor: 0, neurons: 0 };
    entry.neurons += row.units;
    dayMap.set(day, entry);
  }
  const expenseRows = await prisma.expense.findMany({ where: { spentAt: { gte: since }, isActive: true }, select: { spentAt: true, amountMinor: true } });
  for (const row of expenseRows) {
    const day = key(row.spentAt);
    const entry = dayMap.get(day) ?? { day, revenueMinor: 0, expensesMinor: 0, neurons: 0 };
    entry.expensesMinor += row.amountMinor;
    dayMap.set(day, entry);
  }

  const activeByPlan = await prisma.subscription.findMany({
    where: { status: "ACTIVE" },
    include: { plan: true },
  });
  const mrrMinor = activeByPlan.reduce((sum, sub) => {
    const divisor = sub.plan.interval === "YEAR" ? 12 : 1;
    return sum + Math.round(sub.plan.priceMinor / divisor);
  }, 0);

  return {
    days,
    revenueMinor,
    refundsMinor,
    expensesMinor,
    aiCostMinor,
    profitMinor: revenueMinor - refundsMinor - expensesMinor - aiCostMinor,
    mrrMinor,
    byPlan: Array.from(byPlanMap.values()).sort((a, b) => b.revenueMinor - a.revenueMinor),
    byDay: Array.from(dayMap.values()).sort((a, b) => a.day.localeCompare(b.day)),
    recentExpenses: expensesList.map((row) => ({
      id: row.id,
      amountMinor: row.amountMinor,
      category: row.category,
      note: row.note,
      spentAt: row.spentAt.toISOString(),
      isActive: row.isActive,
    })),
  };
}

export async function listAudit(): Promise<AdminAuditDto[]> {
  const rows = await prisma.auditLog.findMany({
    include: { actor: { select: { email: true, name: true, telegramAccount: { select: { telegramId: true } } } } },
    orderBy: { createdAt: "desc" },
    take: 200,
  });
  return rows.map((row) => ({
    id: row.id,
    actor: row.actor?.email ?? row.actor?.name ?? (row.actor?.telegramAccount?.telegramId.toString() ?? null),
    action: row.action,
    targetType: row.targetType,
    targetId: row.targetId,
    diff: row.diff,
    createdAt: row.createdAt.toISOString(),
  }));
}

export async function getContent(): Promise<AdminCourseDto[]> {
  const courses = await prisma.course.findMany({
    include: {
      modules: {
        orderBy: { order: "asc" },
        include: {
          lessons: {
            orderBy: { order: "asc" },
            include: { exercises: { where: { isActive: true }, orderBy: { order: "asc" } } },
          },
        },
      },
    },
    orderBy: { createdAt: "asc" },
  });
  return courses.map((course) => ({
    id: course.id,
    slug: course.slug,
    title: course.title,
    level: course.level,
    published: course.published,
    modules: course.modules.map((module) => ({
      id: module.id,
      title: module.title,
      order: module.order,
      lessons: module.lessons.map((lesson) => ({
        id: lesson.id,
        title: lesson.title,
        order: lesson.order,
        published: lesson.published,
        exercises: lesson.exercises.map((exercise) => ({
          id: exercise.id,
          type: exercise.type,
          prompt: exercise.prompt,
          order: exercise.order,
          points: exercise.points,
          isActive: exercise.isActive,
          payload: exercise.payload,
        })),
      })),
    })),
  }));
}

function slugify(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9а-яё_-]+/gi, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
}

function validLevel(value: unknown): Prisma.CourseCreateInput["level"] {
  const level = String(value ?? "A1").toUpperCase();
  if (!["A1", "A2", "B1", "B2", "C1", "C2"].includes(level)) fail("Некорректный уровень курса", 422);
  return level as Prisma.CourseCreateInput["level"];
}

function requestedOrder(value: unknown, fallback: number) {
  if (value === undefined || value === null || value === "") return fallback;
  const order = Number(value);
  if (!Number.isInteger(order) || order < 1 || order > 10000) fail("Некорректный порядок", 422);
  return order;
}

export async function createCourse(input: unknown, actor: AdminActor) {
  const body = input as Record<string, unknown>;
  const title = String(body.title ?? "").trim();
  if (title.length < 2 || title.length > 120) fail("Укажите название курса", 422);
  const slug = String(body.slug ?? "").trim() || slugify(title);
  if (!/^[a-z0-9а-яё_-]{3,64}$/i.test(slug)) fail("Некорректный slug курса", 422);

  const row = await prisma.course.create({
    data: {
      slug,
      title,
      description: String(body.description ?? "") || null,
      level: validLevel(body.level),
      published: body.published === true,
    },
  });
  await prisma.auditLog.create({
    data: { actorId: actor.id, action: "COURSE_CREATE", targetType: "COURSE", targetId: row.id, diff: json(body) },
  });
  return { id: row.id };
}

export async function createModule(input: unknown, actor: AdminActor) {
  const body = input as Record<string, unknown>;
  const courseId = String(body.courseId ?? "");
  const title = String(body.title ?? "").trim();
  if (!courseId || title.length < 2) fail("Укажите курс и название модуля", 422);
  const last = await prisma.module.findFirst({ where: { courseId }, orderBy: { order: "desc" }, select: { order: true } });
  const order = requestedOrder(body.order, (last?.order ?? 0) + 1);
  const row = await prisma.module.create({
    data: {
      courseId,
      order,
      title,
      description: String(body.description ?? "") || null,
    },
  });
  await prisma.auditLog.create({
    data: { actorId: actor.id, action: "MODULE_CREATE", targetType: "MODULE", targetId: row.id, diff: json({ ...body, order }) },
  });
  return { id: row.id };
}

export async function createLesson(input: unknown, actor: AdminActor) {
  const body = input as Record<string, unknown>;
  const moduleId = String(body.moduleId ?? "");
  const title = String(body.title ?? "").trim();
  if (!moduleId || title.length < 2) fail("Укажите модуль и название урока", 422);
  const last = await prisma.lesson.findFirst({ where: { moduleId }, orderBy: { order: "desc" }, select: { order: true } });
  const order = requestedOrder(body.order, (last?.order ?? 0) + 1);
  const row = await prisma.lesson.create({
    data: {
      moduleId,
      order,
      title,
      summary: String(body.summary ?? "") || null,
      estimatedMinutes: Number(body.estimatedMinutes ?? 15),
      published: body.published === true,
      content: json(body.content ?? { blocks: [] }),
    },
  });
  await prisma.auditLog.create({
    data: { actorId: actor.id, action: "LESSON_CREATE", targetType: "LESSON", targetId: row.id, diff: json({ ...body, order }) },
  });
  return { id: row.id };
}

export async function patchExercise(id: string, input: unknown, actor: AdminActor) {
  const body = adminExercisePatchSchema.parse(input);
  if (body.payload && ["LISTENING", "SPEAKING_PROMPT"].includes(String(body.payload.type))) {
    fail("Этот тип задания недоступен в новом курсе", 422);
  }
  const row = await prisma.exercise.update({
    where: { id },
    data: {
      ...(body.prompt !== undefined ? { prompt: body.prompt } : {}),
      ...(body.points !== undefined ? { points: body.points } : {}),
      ...(body.payload ? { payload: json(body.payload) } : {}),
    },
  });
  await prisma.auditLog.create({
    data: { actorId: actor.id, action: "EXERCISE_UPDATE", targetType: "EXERCISE", targetId: id, diff: json(body) },
  });
  return { id: row.id };
}

export async function archiveExercise(id: string, actor: AdminActor) {
  await prisma.exercise.update({ where: { id }, data: { isActive: false } });
  await prisma.auditLog.create({
    data: { actorId: actor.id, action: "EXERCISE_ARCHIVE", targetType: "EXERCISE", targetId: id, diff: json({ isActive: false }) },
  });
  return { ok: true };
}
