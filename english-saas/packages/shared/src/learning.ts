import { z } from "zod";

export const ExerciseType = {
  SINGLE_CHOICE: "SINGLE_CHOICE",
  MULTIPLE_CHOICE: "MULTIPLE_CHOICE",
  FILL_GAP: "FILL_GAP",
  MATCHING: "MATCHING",
  LISTENING: "LISTENING",
  ORDERING: "ORDERING",
  SPEAKING_PROMPT: "SPEAKING_PROMPT",
} as const;
export type ExerciseType = (typeof ExerciseType)[keyof typeof ExerciseType];

export const exerciseTypeSchema = z.enum([
  "SINGLE_CHOICE",
  "MULTIPLE_CHOICE",
  "FILL_GAP",
  "MATCHING",
  "LISTENING",
  "ORDERING",
  "SPEAKING_PROMPT",
]);

const baseExercise = z.object({
  id: z.string().optional(),
  prompt: z.string().min(1),
  explanation: z.string().optional(),
  points: z.number().int().positive().default(1),
});

export const singleChoicePayloadSchema = baseExercise.extend({
  type: z.literal("SINGLE_CHOICE"),
  options: z.array(z.object({ id: z.string(), text: z.string() })).min(2),
  correctOptionId: z.string(),
});

export const multipleChoicePayloadSchema = baseExercise.extend({
  type: z.literal("MULTIPLE_CHOICE"),
  options: z.array(z.object({ id: z.string(), text: z.string() })).min(2),
  correctOptionIds: z.array(z.string()).min(1),
});

export const fillGapPayloadSchema = baseExercise.extend({
  type: z.literal("FILL_GAP"),
  text: z.string().min(1),
  answers: z.array(z.string().min(1)).min(1),
});

export const matchingPayloadSchema = baseExercise.extend({
  type: z.literal("MATCHING"),
  pairs: z.array(z.object({ left: z.string(), right: z.string() })).min(2),
});

export const listeningPayloadSchema = baseExercise.extend({
  type: z.literal("LISTENING"),
  audioUrl: z.string().url(),
  question: z.string().min(1),
  options: z.array(z.object({ id: z.string(), text: z.string() })).min(2),
  correctOptionId: z.string(),
});

export const orderingPayloadSchema = baseExercise.extend({
  type: z.literal("ORDERING"),
  items: z.array(z.string().min(1)).min(2),
  correctOrder: z.array(z.number().int().nonnegative()).min(2),
});

export const speakingPromptPayloadSchema = baseExercise.extend({
  type: z.literal("SPEAKING_PROMPT"),
  targetText: z.string().optional(),
  rubric: z.array(z.string()).default(["pronunciation", "fluency", "accuracy"]),
  maxDurationSec: z.number().int().positive().max(120).default(30),
});

export const exercisePayloadSchema = z.discriminatedUnion("type", [
  singleChoicePayloadSchema,
  multipleChoicePayloadSchema,
  fillGapPayloadSchema,
  matchingPayloadSchema,
  listeningPayloadSchema,
  orderingPayloadSchema,
  speakingPromptPayloadSchema,
]);

export type ExercisePayload = z.infer<typeof exercisePayloadSchema>;
