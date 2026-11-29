import { z } from "zod";
import { exercisePayloadSchema, exerciseTypeSchema } from "@english-saas/shared";

export const registerSchema = z.object({
  name: z.string().min(2, "Введите имя"),
  email: z.string().email("Некорректный email"),
  password: z.string().min(8, "Минимум 8 символов"),
});

export const loginSchema = z.object({
  email: z.string().email("Некорректный email"),
  password: z.string().min(1, "Введите пароль"),
});

export const courseSchema = z.object({
  slug: z.string().min(2).regex(/^[a-z0-9-]+$/, "slug: латиница, цифры, дефис"),
  title: z.string().min(2),
  description: z.string().optional(),
  level: z.enum(["A1", "A2", "B1", "B2", "C1", "C2"]),
  published: z.boolean().default(false),
});

export const moduleSchema = z.object({
  courseId: z.string().min(1),
  title: z.string().min(2),
  order: z.coerce.number().int().positive(),
  description: z.string().optional(),
});

export const lessonSchema = z.object({
  moduleId: z.string().min(1),
  title: z.string().min(2),
  order: z.coerce.number().int().positive(),
  summary: z.string().optional(),
  estimatedMinutes: z.coerce.number().int().positive().default(10),
  published: z.boolean().default(false),
});

export const exerciseSchema = z.object({
  lessonId: z.string().min(1),
  order: z.coerce.number().int().positive(),
  type: exerciseTypeSchema,
  prompt: z.string().min(1),
  points: z.coerce.number().int().positive().default(1),
  payload: exercisePayloadSchema,
});
