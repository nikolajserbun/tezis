import type { AiTutorRequest } from "@english-saas/shared";
import { GeminiLlmProvider } from "./gemini";
import { OpenAiCompatibleLlmProvider } from "./openai-compatible";

export interface AiCompletion {
  content: string;
  tokensIn?: number;
  tokensOut?: number;
  neurons?: number;
  raw?: unknown;
}

export interface LlmProvider {
  name: string;
  complete(input: { system: string; messages: Array<{ role: "user" | "assistant"; content: string }>; maxTokens?: number }): Promise<AiCompletion>;
}

const DEFAULT_NEURONS_PER_1K_TOKENS = 25;

export function estimateNeurons(tokens: number, env: NodeJS.ProcessEnv | Record<string, string | undefined> = process.env): number {
  const raw = Number(env.AI_NEURONS_PER_1K_TOKENS ?? DEFAULT_NEURONS_PER_1K_TOKENS);
  const rate = Number.isFinite(raw) ? Math.max(raw, 0) : DEFAULT_NEURONS_PER_1K_TOKENS;
  return (Math.max(tokens, 0) * rate) / 1000;
}

export class MockLlmProvider implements LlmProvider {
  name = "mock";
  private env: NodeJS.ProcessEnv | Record<string, string | undefined>;

  constructor(env: NodeJS.ProcessEnv | Record<string, string | undefined> = process.env) {
    this.env = env;
  }

  async complete(input: { system: string; messages: Array<{ role: "user" | "assistant"; content: string }> }): Promise<AiCompletion> {
    const last = [...input.messages].reverse().find((m) => m.role === "user")?.content ?? "";
    const tokensIn = Math.ceil(last.length / 4);
    const tokensOut = 30;
    return {
      content: `Mock tutor response: I understood "${last.slice(0, 120)}". Let's practice this step by step.`,
      tokensIn,
      tokensOut,
      neurons: estimateNeurons(tokensIn + tokensOut, this.env),
    };
  }
}

export function tutorSystemPrompt(): string {
  return "Ты репетитор английского языка. Помоги мне разобраться с вопросом.";
}

/** Backward-compatible name used by the existing tutor route. */
export function buildTutorSystemPrompt(_req?: AiTutorRequest): string {
  return tutorSystemPrompt();
}

export function openAiCompatibleBaseUrl(env: NodeJS.ProcessEnv | Record<string, string | undefined>): string | undefined {
  if (env.AI_BASE_URL) return env.AI_BASE_URL;
  if (env.CLOUDFLARE_ACCOUNT_ID) {
    const account = env.CLOUDFLARE_ACCOUNT_ID.trim().replace(/^\/+|\/+$/g, "");
    return `https://api.cloudflare.com/client/v4/accounts/${account}/ai/v1`;
  }
  return undefined;
}

export function createLlmProvider(env: NodeJS.ProcessEnv | Record<string, string | undefined> = process.env): LlmProvider {
  const provider = (env.AI_PROVIDER ?? "mock").toLowerCase();
  if (provider === "cloudflare" || provider === "openai") {
    const baseUrl = openAiCompatibleBaseUrl(env);
    if (!baseUrl) throw new Error("AI_BASE_URL или CLOUDFLARE_ACCOUNT_ID не настроены. Укажите их в окружении или используйте AI_PROVIDER=mock.");
    return new OpenAiCompatibleLlmProvider({
      apiKey: env.AI_API_KEY ?? "",
      model: env.AI_MODEL ?? "@cf/meta/llama-3.1-8b-instruct",
      baseUrl,
      neuronsPer1kTokens: Number(env.AI_NEURONS_PER_1K_TOKENS ?? DEFAULT_NEURONS_PER_1K_TOKENS),
    });
  }
  if (provider === "gemini") {
    return new GeminiLlmProvider({ apiKey: env.GEMINI_API_KEY ?? env.AI_API_KEY, model: env.AI_MODEL, baseUrl: env.AI_BASE_URL });
  }
  return new MockLlmProvider(env);
}
