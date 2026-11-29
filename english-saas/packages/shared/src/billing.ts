import { z } from "zod";

export const BillingProvider = {
  YOOKASSA: "YOOKASSA",
  TELEGRAM_STARS: "TELEGRAM_STARS",
  MANUAL: "MANUAL",
} as const;
export type BillingProvider = (typeof BillingProvider)[keyof typeof BillingProvider];

export const PaymentStatus = {
  PENDING: "PENDING",
  PAID: "PAID",
  FAILED: "FAILED",
  CANCELED: "CANCELED",
  REFUNDED: "REFUNDED",
} as const;
export type PaymentStatus = (typeof PaymentStatus)[keyof typeof PaymentStatus];

export const SubscriptionStatus = {
  TRIALING: "TRIALING",
  ACTIVE: "ACTIVE",
  PAST_DUE: "PAST_DUE",
  CANCELED: "CANCELED",
  EXPIRED: "EXPIRED",
} as const;
export type SubscriptionStatus = (typeof SubscriptionStatus)[keyof typeof SubscriptionStatus];

export const EntitlementStatus = {
  ACTIVE: "ACTIVE",
  INACTIVE: "INACTIVE",
  EXPIRED: "EXPIRED",
  REVOKED: "REVOKED",
} as const;
export type EntitlementStatus = (typeof EntitlementStatus)[keyof typeof EntitlementStatus];

export const PlanCode = {
  FREE: "FREE",
  START: "START",
  PRO: "PRO",
} as const;
export type PlanCode = (typeof PlanCode)[keyof typeof PlanCode];

export const planSchema = z.object({
  code: z.enum(["FREE", "START", "PRO"]),
  name: z.string(),
  priceMinor: z.number().int().nonnegative(),
  currency: z.literal("RUB"),
  interval: z.enum(["MONTH", "YEAR"]),
  features: z.array(z.string()),
  limits: z.object({
    aiMessagesPerDay: z.number().int().nonnegative(),
    speakingChecksPerDay: z.number().int().nonnegative(),
    activeCourses: z.number().int().nonnegative(),
  }),
});

export type Plan = z.infer<typeof planSchema>;

export const webhookEventSchema = z.object({
  provider: z.enum(["YOOKASSA", "TELEGRAM_STARS", "MANUAL"]),
  externalEventId: z.string().min(1),
  type: z.string().min(1),
  payload: z.unknown(),
});

export type WebhookEventInput = z.infer<typeof webhookEventSchema>;
