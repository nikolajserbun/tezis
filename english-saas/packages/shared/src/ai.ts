import { z } from "zod";

export const aiRoleSchema = z.enum(["system", "user", "assistant", "tool"]);
export type AiRole = z.infer<typeof aiRoleSchema>;

export const aiMessageSchema = z.object({
  role: aiRoleSchema,
  content: z.string().min(1),
});

export const aiTutorRequestSchema = z.object({
  userId: z.string().min(1),
  conversationId: z.string().optional(),
  lessonId: z.string().optional(),
  message: z.string().min(1).max(4000),
  level: z.enum(["A1", "A2", "B1", "B2", "C1", "C2"]).optional(),
});

export type AiTutorRequest = z.infer<typeof aiTutorRequestSchema>;

export const speechAssessmentResultSchema = z.object({
  transcript: z.string(),
  pronunciationScore: z.number().min(0).max(100),
  fluencyScore: z.number().min(0).max(100),
  accuracyScore: z.number().min(0).max(100),
  feedback: z.string(),
  issues: z.array(
    z.object({
      type: z.string(),
      message: z.string(),
      severity: z.enum(["low", "medium", "high"]).default("medium"),
    }),
  ),
});

export type SpeechAssessmentResult = z.infer<typeof speechAssessmentResultSchema>;
