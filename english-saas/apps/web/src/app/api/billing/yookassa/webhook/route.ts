import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { YooKassaProvider } from "@english-saas/integrations";
import { activateSubscriptionFromPayment } from "@/lib/billing";

export async function POST(request: Request) {
  const rawBody = await request.text();
  const provider = new YooKassaProvider({
    shopId: process.env.YOOKASSA_SHOP_ID,
    secretKey: process.env.YOOKASSA_SECRET_KEY,
    webhookSecret: process.env.YOOKASSA_WEBHOOK_SECRET,
  });

  try {
    const event = await provider.verifyAndNormalizeWebhook({
      rawBody,
      headers: Object.fromEntries(request.headers.entries()),
    });

    const existing = await prisma.webhookEvent.findUnique({
      where: { provider_externalEventId: { provider: "YOOKASSA", externalEventId: event.externalEventId } },
    });
    if (existing?.status === "PROCESSED") {
      return NextResponse.json({ ok: true, idempotent: true });
    }

    const record = await prisma.webhookEvent.upsert({
      where: { provider_externalEventId: { provider: "YOOKASSA", externalEventId: event.externalEventId } },
      update: { payload: event.payload as any, type: event.type, status: "RECEIVED", error: null },
      create: {
        provider: "YOOKASSA",
        externalEventId: event.externalEventId,
        type: event.type,
        payload: event.payload as any,
        status: "RECEIVED",
      },
    });

    const externalPaymentId = event.externalPaymentId;
    if (!externalPaymentId) {
      await prisma.webhookEvent.update({ where: { id: record.id }, data: { status: "IGNORED", processedAt: new Date(), error: "No externalPaymentId" } });
      return NextResponse.json({ ok: true, ignored: true });
    }

    const payment = await prisma.payment.findFirst({
      where: { provider: "YOOKASSA", externalId: externalPaymentId },
      orderBy: { createdAt: "desc" },
    });
    if (!payment) {
      await prisma.webhookEvent.update({ where: { id: record.id }, data: { status: "FAILED", error: `Payment not found: ${externalPaymentId}` } });
      return NextResponse.json({ error: "Payment not found" }, { status: 404 });
    }

    const status = event.status ?? (event.type === "payment.succeeded" ? "PAID" : event.type === "payment.canceled" ? "CANCELED" : "PENDING");
    await activateSubscriptionFromPayment({ paymentId: payment.id, provider: "YOOKASSA", externalPaymentId, status: status as any });

    await prisma.webhookEvent.update({
      where: { id: record.id },
      data: { status: "PROCESSED", processedAt: new Date(), paymentId: payment.id, error: null },
    });

    return NextResponse.json({ ok: true });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Webhook error";
    console.error("yookassa webhook error", e);
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
