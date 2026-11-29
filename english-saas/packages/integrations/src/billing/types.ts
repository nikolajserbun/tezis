import type { BillingProvider, PaymentStatus } from "@english-saas/shared";

export interface CreatePaymentInput {
  userId: string;
  planCode: string;
  amountMinor: number;
  currency: "RUB";
  description: string;
  returnUrl?: string;
  metadata?: Record<string, string>;
}

export interface CreatePaymentResult {
  provider: BillingProvider;
  externalPaymentId: string;
  status: PaymentStatus;
  checkoutUrl?: string;
  clientPayload?: Record<string, unknown>;
}

export interface NormalizedWebhookEvent {
  provider: BillingProvider;
  externalEventId: string;
  externalPaymentId?: string;
  type: string;
  status?: PaymentStatus;
  payload: unknown;
}

export interface BillingProviderAdapter {
  provider: BillingProvider;
  createPayment(input: CreatePaymentInput): Promise<CreatePaymentResult>;
  verifyAndNormalizeWebhook(args: {
    rawBody: string;
    headers: Record<string, string | undefined>;
  }): Promise<NormalizedWebhookEvent>;
}
