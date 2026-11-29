import "dotenv/config";
import { Bot, InlineKeyboard, webhookCallback } from "grammy";
import http from "node:http";
import crypto from "node:crypto";
import { PrismaClient } from "@english-saas/db";

const token = process.env.TELEGRAM_BOT_TOKEN;
if (!token) {
  console.error("TELEGRAM_BOT_TOKEN is required");
  process.exit(1);
}

const webUrl = process.env.WEB_URL ?? "http://localhost:3000";
const prisma = new PrismaClient();
const bot = new Bot(token);

function hashToken(value: string) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

async function findLinkedUser(telegramId: number) {
  return prisma.telegramAccount.findUnique({ where: { telegramId: BigInt(telegramId) }, include: { user: true } });
}

bot.command("start", async (ctx) => {
  const payload = ctx.match?.trim();
  if (payload?.startsWith("subscribe_")) {
    const planCode = payload.replace(/^subscribe_/, "").toUpperCase();
    if (["START", "PRO"].includes(planCode)) {
      ctx.match = planCode as any;
      // reuse callback flow by simulating command intent
      await ctx.reply(`Оформление тарифа ${planCode} через Telegram Stars. Нажмите /subscribe и выберите тариф, либо используйте кнопку ниже.`);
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

  const kb = new InlineKeyboard().webApp("Открыть Mini App", `${webUrl}/miniapp`).url("Открыть сайт", webUrl);
  await ctx.reply(
    "Добро пожаловать в English SaaS! Я помогу с напоминаниями, прогрессом и быстрыми заданиями. Откройте Mini App для полноценного обучения.",
    { reply_markup: kb },
  );
});

bot.command("lesson", async (ctx) => {
  const linked = ctx.from ? await findLinkedUser(ctx.from.id) : null;
  if (!linked) return await ctx.reply(`Привяжите аккаунт на сайте: ${webUrl}/app/profile`);
  const progress = await prisma.lessonProgress.findMany({ where: { userId: linked.userId, status: "COMPLETED" }, select: { lessonId: true } });
  const lesson = await prisma.lesson.findFirst({
    where: { published: true, id: { notIn: progress.map((p) => p.lessonId) } },
    orderBy: [{ module: { order: "asc" } }, { order: "asc" }],
    include: { module: { include: { course: true } } },
  });
  if (!lesson) return await ctx.reply("Все опубликованные уроки пройдены. Отличная работа!");
  await ctx.reply(`Следующий урок: ${lesson.module.course.title} / ${lesson.title}\n${webUrl}/app/lessons/${lesson.id}`);
});

bot.command("progress", async (ctx) => {
  const linked = ctx.from ? await findLinkedUser(ctx.from.id) : null;
  if (!linked) return await ctx.reply(`Привяжите аккаунт на сайте: ${webUrl}/app/profile`);
  const [completed, streak] = await Promise.all([
    prisma.lessonProgress.count({ where: { userId: linked.userId, status: "COMPLETED" } }),
    prisma.streak.findUnique({ where: { userId: linked.userId } }),
  ]);
  await ctx.reply(`Прогресс: ${completed} уроков завершено\nСтрик: ${streak?.current ?? 0} дней\nКабинет: ${webUrl}/app`);
});

const STAR_PRICES: Record<string, number> = { START: Number(process.env.STARS_START_PRICE ?? 100), PRO: Number(process.env.STARS_PRO_PRICE ?? 250) };

bot.command("subscribe", async (ctx) => {
  const linked = ctx.from ? await findLinkedUser(ctx.from.id) : null;
  if (!linked) return await ctx.reply(`Привяжите аккаунт на сайте: ${webUrl}/app/profile`);
  const kb = new InlineKeyboard()
    .text("START", "buy:START").text("PRO", "buy:PRO").row()
    .url("Оплатить на сайте", `${webUrl}/app/billing`);
  await ctx.reply("Выберите тариф для оплаты Telegram Stars:", { reply_markup: kb });
});

bot.callbackQuery(/^buy:(START|PRO)$/, async (ctx) => {
  const planCode = ctx.match?.[1] as "START" | "PRO";
  const linked = ctx.from ? await findLinkedUser(ctx.from.id) : null;
  if (!linked) { await ctx.answerCallbackQuery({ text: "Сначала привяжите аккаунт" }); return; }
  const plan = await prisma.plan.findUnique({ where: { code: planCode } });
  if (!plan) { await ctx.answerCallbackQuery({ text: "Тариф не найден" }); return; }
  const stars = STAR_PRICES[planCode] ?? 100;
  const payload = `plan:${planCode}:user:${linked.userId}:ts:${Date.now()}`;
  const payment = await prisma.payment.create({
    data: {
      userId: linked.userId,
      provider: "TELEGRAM_STARS",
      amountMinor: stars,
      currency: "XTR",
      status: "PENDING",
      description: `Подписка ${plan.name} (Telegram Stars)`,
      metadata: { planCode, stars, invoicePayload: payload },
    },
  });
  await ctx.answerCallbackQuery();
  await ctx.api.sendInvoice(ctx.from.id, `Подписка ${plan.name}`, `Доступ к тарифу ${plan.name} в English SaaS`, payload, "XTR", [{ label: plan.name, amount: stars }], {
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
  await ctx.reply("Используйте /start, /lesson, /progress или /subscribe. Для обучения откройте Mini App.");
});

bot.catch((err) => console.error("bot error", err));

const mode = process.env.BOT_MODE ?? "polling";
if (mode === "webhook") {
  const port = Number(process.env.BOT_PORT ?? 3001);
  const path = process.env.BOT_WEBHOOK_PATH ?? "/telegram/webhook";
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
  const handler = webhookCallback(bot, "http", { secretToken: secret });
  const server = http.createServer((req, res) => {
    if (req.url === "/health") {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ ok: true }));
      return;
    }
    if (req.url === path) return handler(req, res);
    res.writeHead(404).end();
  });
  server.listen(port, () => console.log(`Bot webhook listening on :${port}${path}`));
} else {
  bot.start();
  console.log("Bot started in polling mode");
}
