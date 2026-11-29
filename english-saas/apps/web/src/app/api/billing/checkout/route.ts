import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { YooKassaProvider } from "@english-saas/integrations";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await request.json().catch(() => ({}));
  const planCode = String(body?.planCode ?? "");
  if (!["START", "PRO"].includes(planCode)) return NextResponse.json({ error: "Invalid planCode" }, { status: 400 });

  const plan = await prisma.plan.findUnique({ where: { code: planCode } });
  if (!plan || !plan.isActive) return NextResponse.json({ error: "Plan not found" }, { status: 404 });

  const provider = new YooKassaProvider({
    shopId: process.env.YOOKASSA_SHOP_ID,
    secretKey: process.env.YOOKASSA_SECRET_KEY,
    webhookSecret: process.env.YOOKASSA_WEBHOOK_SECRET,
  });

  const origin = process.env.WEB_URL ?? new URL(request.url).origin;
  const paymentIntent = await provider.createPayment({
    amountMinor: plan.priceMinor,
    currency: "RUB",
    userId: user.id,
    planCode: plan.code,
    description: `Подписка ${plan.name}`,
    returnUrl: `${origin}/app/billing?status=return`,
    metadata: { planCode: plan.code, userId: user.id },
  });

  const payment = await prisma.payment.create({
    data: {
      userId: user.id,
      provider: "YOOKASSA",
      externalId: paymentIntent.externalPaymentId,
      amountMinor: plan.priceMinor,
      currency: "RUB",
      status: paymentIntent.status === "PAID" ? "PAID" : "PENDING",
      description: `Подписка ${plan.name}`,
      metadata: { planCode: plan.code, providerPayload: (paymentIntent.clientPayload as any) ?? null },
    },
  });

  if (paymentIntent.status === "PAID") {
    const { activateSubscriptionFromPayment } = await import("@/lib/billing");
    await activateSubscriptionFromPayment({ paymentId: payment.id, provider: "YOOKASSA", externalPaymentId: paymentIntent.externalPaymentId, status: "PAID" });
  }

  return NextResponse.json({ ok: true, checkoutUrl: paymentIntent.checkoutUrl, paymentId: payment.id });
}
