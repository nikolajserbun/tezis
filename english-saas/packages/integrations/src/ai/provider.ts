import type { AiTutorRequest } from "@english-saas/shared";
import { GeminiLlmProvider } from "./gemini";

export interface AiCompletion {
  content: string;
  tokensIn?: number;
  tokensOut?: number;
  raw?: unknown;
}

export interface LlmProvider {
  name: string;
  complete(input: { system: string; messages: Array<{ role: "user" | "assistant"; content: string }>; maxTokens?: number }): Promise<AiCompletion>;
}

export class MockLlmProvider implements LlmProvider {
  name = "mock";
  async complete(input: { system: string; messages: Array<{ role: "user" | "assistant"; content: string }> }): Promise<AiCompletion> {
    const last = [...input.messages].reverse().find((m) => m.role === "user")?.content ?? "";
    return {
      content: `Mock tutor response: I understood "${last.slice(0, 120)}". Let's practice this step by step.`,
      tokensIn: Math.ceil(last.length / 4),
      tokensOut: 30,
    };
  }
}

export function buildTutorSystemPrompt(req: AiTutorRequest): string {
  return [
    "Ты — AI-репетитор английского для русскоязычных учеников.",
    "Отвечай понятно, доброжелательно, с краткими примерами.",
    "Если уместно, показывай ошибку, исправление и короткое объяснение.",
    `Уровень ученика: ${req.level ?? "не указан"}.`,
    req.lessonId ? `Контекст: урок ${req.lessonId}.` : "Контекст: общий разговорный чат.",
  ].join(" ");
}

export function createLlmProvider(env: NodeJS.ProcessEnv | Record<string, string | undefined> = process.env): LlmProvider {
  const provider = (env.AI_PROVIDER ?? "mock").toLowerCase();
  if (provider === "gemini") {
    return new GeminiLlmProvider({ apiKey: env.GEMINI_API_KEY ?? env.AI_API_KEY, model: env.AI_MODEL, baseUrl: env.AI_BASE_URL });
  }
  return new MockLlmProvider();
}
