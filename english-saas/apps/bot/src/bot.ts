import crypto from "node:crypto";
import { Bot, InlineKeyboard } from "grammy";
import { ensureTelegramUser, prisma } from "@english-saas/db";
import { createLoginLinkToken } from "@english-saas/integrations";
import { starsForRubles } from "@english-saas/shared";

function hashToken(value: string) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

async function findLinkedUser(telegramId: number) {
  return prisma.telegramAccount.findUnique({ where: { telegramId: BigInt(telegramId) }, include: { user: true } });
}

/**
 * Creates a fresh grammY bot instance with all handlers registered.
 * Safe to call from a serverless webhook handler or from a long-running process.
 */
export function createBot(): Bot {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) throw new Error("TELEGRAM_BOT_TOKEN is required");
  const webUrl = process.env.WEB_URL ?? "http://localhost:3000";
  const bot = new Bot(token);
  const STAR_PRICES: Record<string, number> = {
    START: starsForRubles(249),
    PRO: starsForRubles(999),
  };
  const PLAN_LIMITS: Record<string, { lessonsPerDay: number | null; neuronsPerDay: number }> = {
    FREE: { lessonsPerDay: 1, neuronsPerDay: 0 },
    START: { lessonsPerDay: 3, neuronsPerDay: 500 },
    PRO: { lessonsPerDay: null, neuronsPerDay: 1500 },
  };

  function moscowDay(): Date {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Europe/Moscow",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(new Date());
    const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
    return new Date(`${get("year")}-${get("month")}-${get("day")}T00:00:00.000Z`);
  }

  async function getUsage(userId: string) {
    const entitlements = await prisma.entitlement.findMany({
      where: { userId, status: "ACTIVE", startsAt: { lte: new Date() }, OR: [{ endsAt: null }, { endsAt: { gt: new Date() } }] },
      select: { code: true },
    });
    const codes = entitlements.map((e) => e.code);
    const planCode = codes.includes("PRO") ? "PRO" : codes.includes("START") ? "START" : "FREE";
    const limits = PLAN_LIMITS[planCode] ?? PLAN_LIMITS.FREE;
    const day = moscowDay();
    const [lessons, neurons] = await Promise.all([
      prisma.dailyUsage.aggregate({ where: { userId, day, feature: "LESSON_COMPLETED" }, _sum: { amount: true } }),
      prisma.dailyUsage.aggregate({ where: { userId, day, feature: "AI_NEURONS" }, _sum: { amount: true } }),
    ]);
    const lessonsUsed = lessons._sum.amount ?? 0;
    const neuronsUsed = neurons._sum.amount ?? 0;
    return { planCode, limits, lessonsUsed, neuronsUsed };
  }

  async function usageText(userId: string) {
    const { planCode, limits, lessonsUsed, neuronsUsed } = await getUsage(userId);
    const lessonsPart = limits.lessonsPerDay === null ? "безлимит" : `${lessonsUsed} / ${limits.lessonsPerDay}`;
    return `Тариф: ${planCode}\nУроков сегодня: ${lessonsPart}\nНейронов сегодня: ${neuronsUsed.toFixed(1)} / ${limits.neuronsPerDay}`;
  }

  function welcomeText() {
    return "Добро пожаловать в Реплику! Аккаунт уже создан — выбирайте, что хотите сделать. Лимиты считаются по Москве: FREE — 1 урок/день, START — 3 урока и 500 нейронов, PRO — безлимит уроков и 1500 нейронов.";
  }

  function mainMenuKeyboard() {
    return new InlineKeyboard()
      .webApp("Открыть обучение", `${webUrl}/miniapp`).row()
      .text("Следующий урок", "menu:lesson")
      .text("Прогресс", "menu:progress").row()
      .text("Подписка", "menu:subscribe")
      .url("Сайт", webUrl);
  }

  function backToMenuKeyboard() {
    return new InlineKeyboard().text("В меню", "menu:home");
  }

  function subscribeKeyboard() {
    return new InlineKeyboard()
      .text(`START — 249 ₽ / ${STAR_PRICES.START} ⭐`, "buy:START").row()
      .text(`PRO — 999 ₽ / ${STAR_PRICES.PRO} ⭐`, "buy:PRO").row()
      .url("Оплатить на сайте", `${webUrl}/app/billing`).row()
      .text("В меню", "menu:home");
  }

  async function nextLessonText(userId: string) {
    const usage = await getUsage(userId);
    if (usage.limits.lessonsPerDay !== null && usage.lessonsUsed >= usage.limits.lessonsPerDay) {
      return `Лимит уроков на сегодня исчерпан. Продолжите завтра в 00:00 по Москве или откройте тариф: ${webUrl}/app/billing`;
    }
    const progress = await prisma.lessonProgress.findMany({
      where: { userId, status: { in: ["COMPLETED", "SKIPPED"] } },
      select: { lessonId: true },
    });
    const lesson = await prisma.lesson.findFirst({
      where: { published: true, id: { notIn: progress.map((p) => p.lessonId) } },
      orderBy: [{ module: { order: "asc" } }, { order: "asc" }],
      include: { module: { include: { course: true } } },
    });
    if (!lesson) return "Все опубликованные уроки пройдены. Отличная работа!";
    return `Следующий урок: ${lesson.module.course.title} / ${lesson.title}\n${webUrl}/app/lessons/${lesson.id}`;
  }

  async function progressText(userId: string) {
    const [completed, skipped, streak, usage] = await Promise.all([
      prisma.lessonProgress.count({ where: { userId, status: "COMPLETED" } }),
      prisma.lessonProgress.count({ where: { userId, status: "SKIPPED" } }),
      prisma.streak.findUnique({ where: { userId } }),
      usageText(userId),
    ]);
    return `Прогресс: ${completed} уроков завершено, ${skipped} пропущено\nСтрик: ${streak?.current ?? 0} дней\n${usage}\nКабинет: ${webUrl}/app`;
  }

  function isAdminRole(role: string) {
    return ["OWNER", "ADMIN", "CONTENT_MANAGER", "SUPPORT"].includes(role);
  }

  bot.command("start", async (ctx) => {
    const payload = ctx.match?.trim();
    if (payload?.startsWith("subscribe_")) {
      const planCode = payload.replace(/^subscribe_/, "").toUpperCase();
      if (["START", "PRO"].includes(planCode)) {
        ctx.match = planCode as any;
        await ctx.reply(`Оформление тарифа ${planCode} через Telegram Stars. Нажмите /subscribe и выберите тариф.`);
      }
    }
    if (payload?.startsWith("link_")) {
      const linkToken = payload.replace(/^link_/, "");
      try {
        const record = await prisma.telegramLinkToken.findUnique({ where: { tokenHash: hashToken(linkToken) }, include: { user: true } });
        if (!record) return await ctx.reply("Ссылка недействительна. Сгенерируйте новую в профиле на сайте.");
        if (record.usedAt) return await ctx.reply("Ссылка уже использована.");
        if (record.expiresAt < new Date()) return await ctx.reply("Ссылка истекла. Сгенерируйте новую.");
        const tg = ctx.from;
        if (!tg) return await ctx.reply("Не удалось определить Telegram пользователя.");
        const existing = await prisma.telegramAccount.findUnique({ where: { telegramId: BigInt(tg.id) } });
        if (existing && existing.userId !== record.userId) return await ctx.reply("Этот Telegram уже привязан к другому аккаунту.");
        await prisma.$transaction([
          prisma.telegramAccount.upsert({
            where: { userId: record.userId },
            update: { telegramId: BigInt(tg.id), username: tg.username, firstName: tg.first_name, lastName: tg.last_name, languageCode: tg.language_code, lastAuthAt: new Date() },
            create: { userId: record.userId, telegramId: BigInt(tg.id), username: tg.username, firstName: tg.first_name, lastName: tg.last_name, languageCode: tg.language_code, lastAuthAt: new Date() },
          }),
          prisma.telegramLinkToken.update({ where: { id: record.id }, data: { usedAt: new Date() } }),
        ]);
        return await ctx.reply("Аккаунт успешно привязан! Теперь можно использовать /progress и Mini App.");
      } catch (e) {
        console.error(e);
        return await ctx.reply("Не удалось привязать аккаунт. Попробуйте снова.");
      }
    }

    if (!ctx.from) return await ctx.reply("Не удалось определить Telegram пользователя.");

    let account: Awaited<ReturnType<typeof ensureTelegramUser>> = null;
    try {
      account = await ensureTelegramUser(ctx.from);
      if (!account || account.status !== "ACTIVE") {
        return await ctx.reply("Аккаунт деактивирован. Напишите в поддержку.");
      }
    } catch (e) {
      console.error("failed to create Telegram account", e);
      return await ctx.reply("Не удалось создать аккаунт. Попробуйте /start ещё раз.");
    }
    if (!account) return;

    await ctx.reply(welcomeText(), { reply_markup: mainMenuKeyboard() });
  });

  bot.callbackQuery(/^menu:(home|lesson|progress|subscribe)$/, async (ctx) => {
    const action = ctx.match?.[1];
    const linked = ctx.from ? await findLinkedUser(ctx.from.id) : null;
    await ctx.answerCallbackQuery();

    if (action === "home" || !linked) {
      await ctx.editMessageText(
        action === "home" ? welcomeText() : "Нажмите /start, чтобы создать аккаунт.",
        { reply_markup: action === "home" ? mainMenuKeyboard() : backToMenuKeyboard() },
      );
      return;
    }

    if (action === "lesson") {
      await ctx.editMessageText(await nextLessonText(linked.userId), { reply_markup: backToMenuKeyboard() });
      return;
    }
    if (action === "progress") {
      await ctx.editMessageText(await progressText(linked.userId), { reply_markup: backToMenuKeyboard() });
      return;
    }
    await ctx.editMessageText("Выберите тариф для оплаты Telegram Stars:", { reply_markup: subscribeKeyboard() });
  });

  bot.command("login", async (ctx) => {
    const linked = ctx.from ? await findLinkedUser(ctx.from.id) : null;
    if (!linked || !isAdminRole(linked.user.role)) {
      await ctx.reply("Команда доступна только администраторам Реплики.");
      return;
    }
    const secret = process.env.AUTH_SECRET;
    if (!secret || secret.length < 16) {
      await ctx.reply("Вход по ссылке пока не настроен на сервере.");
      return;
    }
    try {
      const token = createLoginLinkToken(linked.userId, Number(linked.telegramId), secret, 10);
      const url = `${webUrl}/login?token=${encodeURIComponent(token)}&next=${encodeURIComponent("/admin")}`;
      await ctx.reply(`Ссылка для входа в админ-панель действует 10 минут:\n${url}`);
    } catch (e) {
      console.error("failed to create admin login link", e);
      await ctx.reply("Не удалось создать ссылку для входа. Попробуйте ещё раз.");
    }
  });

  bot.command("lesson", async (ctx) => {
    const linked = ctx.from ? await findLinkedUser(ctx.from.id) : null;
    if (!linked) return await ctx.reply("Нажмите /start, чтобы создать аккаунт и открыть Реплику.");
    await ctx.reply(await nextLessonText(linked.userId));
  });

  bot.command("progress", async (ctx) => {
    const linked = ctx.from ? await findLinkedUser(ctx.from.id) : null;
    if (!linked) return await ctx.reply("Нажмите /start, чтобы создать аккаунт и открыть Реплику.");
    await ctx.reply(await progressText(linked.userId));
  });

  bot.command("subscribe", async (ctx) => {
    const linked = ctx.from ? await findLinkedUser(ctx.from.id) : null;
    if (!linked) return await ctx.reply("Нажмите /start, чтобы создать аккаунт и открыть Реплику.");
    await ctx.reply(`Выберите тариф для оплаты Telegram Stars. Курс: 1 ⭐ = 1,3 ₽. START — 249 ₽ (${STAR_PRICES.START} ⭐), PRO — 999 ₽ (${STAR_PRICES.PRO} ⭐).`, { reply_markup: subscribeKeyboard() });
  });

  bot.callbackQuery(/^buy:(START|PRO)$/, async (ctx) => {
    const planCode = ctx.match?.[1] as "START" | "PRO";
    const linked = ctx.from ? await findLinkedUser(ctx.from.id) : null;
    if (!linked) { await ctx.answerCallbackQuery({ text: "Сначала нажмите /start" }); return; }
    const plan = await prisma.plan.findUnique({ where: { code: planCode } });
    if (!plan) { await ctx.answerCallbackQuery({ text: "Тариф не найден" }); return; }
    const stars = STAR_PRICES[planCode] ?? starsForRubles(plan.priceMinor / 100);
    const rubles = Math.round(plan.priceMinor / 100);
    const payload = `plan:${planCode}:user:${linked.userId}:ts:${Date.now()}`;
    const payment = await prisma.payment.create({
      data: {
        userId: linked.userId,
        provider: "TELEGRAM_STARS",
        amountMinor: stars,
        currency: "XTR",
        status: "PENDING",
        description: `Подписка ${plan.name}: ${rubles} ₽ ≈ ${stars} ⭐`,
        metadata: { planCode, stars, invoicePayload: payload },
      },
    });
    await ctx.answerCallbackQuery();
    await ctx.api.sendInvoice(ctx.from.id, `Подписка ${plan.name}`, `${rubles} ₽ ≈ ${stars} ⭐ · курс 1 ⭐ = 1,3 ₽`, payload, "XTR", [{ label: plan.name, amount: stars }], {
      provider_token: "",
    });
    await prisma.payment.update({ where: { id: payment.id }, data: { externalId: payload } }).catch(() => {});
  });

  bot.on("pre_checkout_query", async (ctx) => {
    try {
      const payload = String(ctx.preCheckoutQuery.invoice_payload ?? "");
      const m = payload.match(/^plan:(START|PRO):user:([a-z0-9]+):ts:\d+$/i);
      if (!m) return await ctx.answerPreCheckoutQuery(false, { error_message: "Некорректный payload" });
      const payment = await prisma.payment.findFirst({ where: { provider: "TELEGRAM_STARS", externalId: payload, status: "PENDING" } });
      if (!payment) return await ctx.answerPreCheckoutQuery(false, { error_message: "Платёж не найден" });
      await ctx.answerPreCheckoutQuery(true);
    } catch (e) {
      console.error("pre_checkout error", e);
      await ctx.answerPreCheckoutQuery(false, { error_message: "Ошибка проверки платежа" });
    }
  });

  bot.on("message:successful_payment", async (ctx) => {
    const sp = ctx.message.successful_payment;
    const payload = String(sp.invoice_payload ?? "");
    const chargeId = String(sp.telegram_payment_charge_id ?? sp.provider_payment_charge_id ?? payload);
    try {
      const payment = await prisma.payment.findFirst({ where: { provider: "TELEGRAM_STARS", externalId: payload } });
      if (!payment) {
        console.error("Stars payment not found for payload", payload);
        return await ctx.reply("Оплата получена, но платёж не найден. Напишите в поддержку.");
      }
      const planCode = String((payment.metadata as any)?.planCode ?? "");
      const plan = await prisma.plan.findUnique({ where: { code: planCode } });
      if (!plan) throw new Error("Plan not found");
      await prisma.$transaction(async (tx) => {
        const fresh = await tx.payment.findUnique({ where: { id: payment.id } });
        if (!fresh) return;
        if (fresh.status === "PAID") return;
        const start = new Date();
        const end = new Date(start);
        end.setMonth(end.getMonth() + (plan.interval === "YEAR" ? 12 : 1));
        let subId = fresh.subscriptionId;
        if (subId) {
          await tx.subscription.update({ where: { id: subId }, data: { status: "ACTIVE", provider: "TELEGRAM_STARS", externalId: chargeId, currentPeriodStart: start, currentPeriodEnd: end } });
        } else {
          const sub = await tx.subscription.create({ data: { userId: fresh.userId, planId: plan.id, provider: "TELEGRAM_STARS", externalId: chargeId, status: "ACTIVE", currentPeriodStart: start, currentPeriodEnd: end } });
          subId = sub.id;
        }
        await tx.payment.update({ where: { id: fresh.id }, data: { status: "PAID", paidAt: new Date(), subscriptionId: subId, externalId: chargeId, metadata: { ...(fresh.metadata as any), chargeId, invoicePayload: payload } as any } });
        await tx.entitlement.updateMany({ where: { userId: fresh.userId, code: plan.code, status: "ACTIVE" }, data: { status: "EXPIRED", endsAt: new Date() } });
        await tx.entitlement.create({ data: { userId: fresh.userId, subscriptionId: subId, code: plan.code, status: "ACTIVE", source: "TELEGRAM_STARS", startsAt: start, endsAt: end, metadata: { paymentId: fresh.id, chargeId } as any } });
        await tx.webhookEvent.upsert({
          where: { provider_externalEventId: { provider: "TELEGRAM_STARS", externalEventId: chargeId } },
          update: { status: "PROCESSED", processedAt: new Date(), paymentId: fresh.id, type: "successful_payment", payload: sp as any },
          create: { provider: "TELEGRAM_STARS", externalEventId: chargeId, type: "successful_payment", payload: sp as any, status: "PROCESSED", processedAt: new Date(), paymentId: fresh.id },
        });
      });
      await ctx.reply(`Оплата получена! Тариф ${planCode} активирован до конца периода. Откройте кабинет: ${webUrl}/app/billing`);
    } catch (e) {
      console.error("successful_payment error", e);
      await ctx.reply("Оплата получена, но при активации произошла ошибка. Мы проверим платёж вручную.");
    }
  });

  bot.on("message:text", async (ctx) => {
    await ctx.reply("Выберите пункт меню или нажмите /start.", { reply_markup: mainMenuKeyboard() });
  });

  bot.catch((err) => console.error("bot error", err));
  return bot;
}
