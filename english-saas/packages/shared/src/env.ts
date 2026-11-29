import { z } from "zod";

const bool = z
  .enum(["true", "false", "1", "0"])
  .default("false")
  .transform((v) => v === "true" || v === "1");

export const serverEnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  WEB_URL: z.string().url(),
  DATABASE_URL: z.string().min(1),
  REDIS_URL: z.string().min(1),
  AUTH_SECRET: z.string().min(16),
  TELEGRAM_BOT_TOKEN: z.string().optional(),
  TELEGRAM_WEBHOOK_SECRET: z.string().optional(),
  YOOKASSA_SHOP_ID: z.string().optional(),
  YOOKASSA_SECRET_KEY: z.string().optional(),
  YOOKASSA_WEBHOOK_SECRET: z.string().optional(),
  TELEGRAM_STARS_ENABLED: bool,
  AI_PROVIDER: z.string().default("mock"),
  AI_API_KEY: z.string().optional(),
  STT_PROVIDER: z.string().default("mock"),
  STT_API_KEY: z.string().optional(),
  SPEECH_ASSESSMENT_PROVIDER: z.string().default("mock"),
  S3_BUCKET: z.string().optional(),
  S3_ENDPOINT: z.string().optional(),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;
