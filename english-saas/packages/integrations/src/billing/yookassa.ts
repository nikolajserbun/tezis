import crypto from "node:crypto";
import type { BillingProviderAdapter, CreatePaymentInput, CreatePaymentResult, NormalizedWebhookEvent } from "./types.js";

export class YooKassaProvider implements BillingProviderAdapter {
  readonly provider = "YOOKASSA" as const;

  constructor(
    private readonly opts: {
      shopId?: string;
      secretKey?: string;
      webhookSecret?: string;
    },
  ) {}

  async createPayment(input: CreatePaymentInput): Promise<CreatePaymentResult> {
    if (!this.opts.shopId || !this.opts.secretKey) {
      return {
        provider: this.provider,
        externalPaymentId: `mock_yk_${crypto.randomUUID()}`,
        status: "PENDING",
        checkoutUrl: input.returnUrl ?? "https://example.test/mock-yookassa-checkout",
      };
    }

    const auth = Buffer.from(`${this.opts.shopId}:${this.opts.secretKey}`).toString("base64");
    const body = {
      amount: { value: (input.amountMinor / 100).toFixed(2), currency: input.currency },
      capture: true,
      confirmation: { type: "redirect", return_url: input.returnUrl ?? "https://example.test/return" },
      description: input.description,
      metadata: { userId: input.userId, planCode: input.planCode, ...input.metadata },
    };

    const res = await fetch("https://api.yookassa.ru/v3/payments", {
      method: "POST",
      headers: {
        Authorization: `Basic ${auth}`,
        "Content-Type": "application/json",
        "Idempotence-Key": crypto.randomUUID(),
      },
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error(`YooKassa createPayment failed: ${res.status}`);
    const data = (await res.json()) as any;
    return {
      provider: this.provider,
      externalPaymentId: String(data.id),
      status: data.status === "succeeded" ? "PAID" : "PENDING",
      checkoutUrl: data.confirmation?.confirmation_url,
      clientPayload: data,
    };
  }

  async verifyAndNormalizeWebhook(args: {
    rawBody: string;
    headers: Record<string, string | undefined>;
  }): Promise<NormalizedWebhookEvent> {
    // TODO: enforce YooKassa webhook source verification strategy for deployment (IP allowlist / secret path / signature where available).
    if (this.opts.webhookSecret) {
      const sig = args.headers["x-webhook-secret"];
      if (sig !== this.opts.webhookSecret) throw new Error("Invalid YooKassa webhook secret");
    }
    const payload = JSON.parse(args.rawBody) as any;
    const eventId = String(payload.id ?? payload.event ?? crypto.randomUUID());
    const object = payload.object ?? {};
    const statusMap: Record<string, any> = {
      "payment.succeeded": "PAID",
      "payment.canceled": "CANCELED",
      "payment.waiting_for_capture": "PENDING",
    };
    return {
      provider: this.provider,
      externalEventId: eventId,
      externalPaymentId: object.id ? String(object.id) : undefined,
      type: String(payload.event ?? "unknown"),
      status: statusMap[payload.event],
      payload,
    };
  }
}
