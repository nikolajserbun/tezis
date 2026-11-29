import crypto from "node:crypto";
import type { BillingProviderAdapter, CreatePaymentInput, CreatePaymentResult, NormalizedWebhookEvent } from "./types.js";

export class TelegramStarsProvider implements BillingProviderAdapter {
  readonly provider = "TELEGRAM_STARS" as const;

  async createPayment(input: CreatePaymentInput): Promise<CreatePaymentResult> {
    // Telegram Stars invoices are created via Bot API sendInvoice/createInvoiceLink in bot/app context.
    return {
      provider: this.provider,
      externalPaymentId: `stars_pending_${crypto.randomUUID()}`,
      status: "PENDING",
      clientPayload: {
        currency: "XTR",
        amount: input.amountMinor,
        description: input.description,
        metadata: input.metadata,
      },
    };
  }

  async verifyAndNormalizeWebhook(args: {
    rawBody: string;
    headers: Record<string, string | undefined>;
  }): Promise<NormalizedWebhookEvent> {
    // Telegram payments arrive through Bot API updates; verification happens at bot webhook boundary.
    const payload = JSON.parse(args.rawBody) as any;
    const ext = payload.telegram_payment_charge_id ?? payload.provider_payment_charge_id ?? crypto.randomUUID();
    return {
      provider: this.provider,
      externalEventId: String(ext),
      externalPaymentId: payload.invoice_payload ? String(payload.invoice_payload) : undefined,
      type: payload.type ?? "telegram.stars.payment",
      status: "PAID",
      payload,
    };
  }
}
