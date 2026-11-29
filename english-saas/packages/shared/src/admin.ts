import { z } from "zod";

export const promoKindSchema = z.enum(["SUBSCRIPTION", "NEURONS"]);
export type PromoKind = z.infer<typeof promoKindSchema>;

export const adminUserPatchSchema = z
  .object({
    status: z.enum(["ACTIVE", "BLOCKED"]).optional(),
    neuronBonus: z.number().int().min(0).max(1000000).optional(),
    planCode: z.enum(["FREE", "START", "PRO"]).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, "Укажите хотя бы одно изменение");

export const adminPromoCreateSchema = z
  .object({
    code: z
      .string()
      .min(3)
      .max(32)
      .regex(/^[A-Z0-9_-]+$/i, "Только латинские буквы, цифры, - и _"),
    kind: promoKindSchema,
    planCode: z.enum(["START", "PRO"]).optional(),
    neurons: z.number().int().min(0).max(100000).optional(),
    maxUses: z.number().int().min(1).max(100000).default(1),
    expiresAt: z.string().datetime().optional(),
  })
  .superRefine((value, ctx) => {
    if (value.kind === "SUBSCRIPTION" && !value.planCode) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["planCode"], message: "Выберите тариф" });
    }
    if (value.kind === "NEURONS" && (!value.neurons || value.neurons < 1)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["neurons"], message: "Укажите количество нейронов" });
    }
  });

export const adminPromoPatchSchema = z.object({
  isActive: z.boolean().optional(),
  maxUses: z.number().int().min(1).max(100000).optional(),
  expiresAt: z.string().datetime().nullable().optional(),
});

export const adminPlanPatchSchema = z.object({
  name: z.string().min(1).max(80).optional(),
  description: z.string().max(500).nullable().optional(),
  priceMinor: z.number().int().min(0).max(100000000).optional(),
  isActive: z.boolean().optional(),
  features: z.array(z.string().min(1).max(120)).max(20).optional(),
  limits: z
    .object({
      lessonsPerDay: z.number().int().min(1).max(1000).nullable(),
      neuronsPerDay: z.number().min(0).max(100000),
    })
    .optional(),
});

export const adminExpenseCreateSchema = z.object({
  amount: z.number().positive().max(100000000),
  category: z.string().min(1).max(80),
  note: z.string().max(500).optional(),
  spentAt: z.string().datetime().optional(),
});

export const promoRedeemSchema = z.object({
  code: z.string().min(3).max(32),
});

export const adminExercisePatchSchema = z.object({
  prompt: z.string().min(1).max(500).optional(),
  points: z.number().int().min(1).max(100).optional(),
  payload: z.record(z.unknown()).optional(),
});

export type AdminUserDto = {
  id: string;
  email: string | null;
  name: string | null;
  role: string;
  status: string;
  telegramId: string | null;
  telegramUsername: string | null;
  planCode: "FREE" | "START" | "PRO";
  subscriptionStatus: string | null;
  neuronBonus: number;
  lessonsCompleted: number;
  neuronsUsedToday: number;
  createdAt: string;
};

export type AdminPromoDto = {
  id: string;
  code: string;
  kind: PromoKind;
  planCode: string | null;
  neurons: number;
  maxUses: number;
  usedCount: number;
  isActive: boolean;
  expiresAt: string | null;
  createdAt: string;
};

export type AdminPlanDto = {
  id: string;
  code: string;
  name: string;
  description: string | null;
  priceMinor: number;
  currency: string;
  interval: string;
  isActive: boolean;
  features: string[];
  limits: { lessonsPerDay: number | null; neuronsPerDay: number };
};

export type AdminSubscriptionDto = {
  id: string;
  userEmail: string | null;
  telegramId: string | null;
  planCode: string;
  planName: string;
  status: string;
  provider: string;
  startedAt: string | null;
  endsAt: string | null;
};

export type AdminExpenseDto = {
  id: string;
  amountMinor: number;
  category: string;
  note: string | null;
  spentAt: string;
  isActive: boolean;
};

export type AdminAuditDto = {
  id: string;
  actor: string | null;
  action: string;
  targetType: string;
  targetId: string | null;
  diff: unknown;
  createdAt: string;
};

export type AdminOverviewDto = {
  users: number;
  activeSubscriptions: number;
  revenue30dMinor: number;
  expenses30dMinor: number;
  lessonsCompleted: number;
  aiNeurons30d: number;
};

export type AdminFinanceDto = {
  days: number;
  revenueMinor: number;
  refundsMinor: number;
  expensesMinor: number;
  aiCostMinor: number;
  profitMinor: number;
  mrrMinor: number;
  byPlan: Array<{ code: string; revenueMinor: number; payments: number }>;
  byDay: Array<{ day: string; revenueMinor: number; expensesMinor: number; neurons: number }>;
  recentExpenses: AdminExpenseDto[];
};

export type AdminCourseDto = {
  id: string;
  slug: string;
  title: string;
  level: string;
  published: boolean;
  modules: Array<{
    id: string;
    title: string;
    order: number;
    lessons: Array<{
      id: string;
      title: string;
      order: number;
      published: boolean;
      exercises: Array<{
        id: string;
        type: string;
        prompt: string;
        order: number;
        points: number;
        isActive: boolean;
        payload: unknown;
      }>;
    }>;
  }>;
};

export type AdminLoginResponse = {
  accessToken: string;
  expiresAt: string;
  user: { id: string; role: string; name: string | null; telegramId: string | null };
};
