import type { AiTutorRequest } from "@english-saas/shared";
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

const MOCK_DICTIONARY: Record<string, string> = {
  apple: "яблоко",
  book: "книга",
  cat: "кот",
  dog: "собака",
  do: "вспомогательный глагол / делать",
  does: "вспомогательный глагол (для he/she/it) / делать",
  hello: "привет",
  he: "он",
  i: "я",
  is: "глагол «быть» (для he/she/it)",
  like: "нравиться / любить",
  love: "любить",
  pen: "ручка",
  please: "пожалуйста",
  she: "она",
  sun: "солнце",
  thank: "спасибо",
  they: "они",
  we: "мы",
  you: "ты / вы",
};

/** Offline fallback that still reads like a tutor instead of a canned stub. */
export function mockTutorReply(message: string, historyLength = 0): string {
  const text = message.trim();
  const lower = text.toLowerCase();
  const quoted = text.match(/["«“'']([^"»”'']{1,60})["»”'']/)?.[1]?.trim();
  const englishWords = text.match(/[A-Za-z][A-Za-z'-]*/g) ?? [];
  const target = quoted ?? englishWords.find((word) => word.length > 2) ?? englishWords[0] ?? text.slice(0, 60);
  const translation = target ? MOCK_DICTIONARY[target.toLowerCase()] : undefined;
  const opener = ["Хороший вопрос.", "Давайте разберёмся.", "Смотрите."][historyLength % 3];
  const asksGrammar = /present simple|grammar|грамматик|правило|время|do\/does/i.test(lower);
  const asksTranslation = /перевед|translate|translation|знач|meaning|что значит|как перевод/i.test(lower);
  const asksExample = /пример|example|как сказать|say/i.test(lower);

  if (asksGrammar && /do|does/i.test(lower)) {
    return `${opener} Do и does помогают задавать вопросы и строить отрицания в Present Simple. Do используем с I / you / we / they, а does — с he / she / it. После does глагол возвращается в начальную форму: не «does likes», а «does like». Пришлите своё предложение — покажу, где здесь нужно do, а где does.`;
  }
  if (asksGrammar) {
    return `${opener} В Present Simple действие повторяется или является фактом. Основа — инфинитив без «to», а в третьем лице единственного числа добавляем -s/-es: she works, he goes. Если рядом есть вопрос или отрицание, появляется do/does. Напишите конкретное предложение — разберу его по частям.`;
  }
  if (asksTranslation) {
    return translation
      ? `${opener} «${target}» — это «${translation}». Лучше всего запоминать слово в фразе: пришлите предложение, где вы его встретили, и я покажу, как перевести его естественно.`
      : `${opener} Без контекста «${target || text}» можно перевести по-разному. Пришлите полное предложение — тогда подберу точный вариант и объясню, почему он подходит.`;
  }
  if (asksExample) {
    return `${opener} Для «${target || text}» проще начать с короткого примера и повторить его вслух: возьмите одну фразу, скажите её три раза, потом замените слово на своё. Напишите, какая фраза вас смущает, — составлю пару похожих примеров.`;
  }
  return translation
    ? `${opener} Вы спрашиваете про «${target}». Это «${translation}». Если покажете фразу целиком, я объясню, как слово работает в контексте, и дам похожий пример.`
    : `${opener} Давайте разберём «${target || text}». Напишите, где вы это встретили или какой вариант кажется неправильным, — я объясню по шагам и подберу пару примеров.`;
}

export class MockLlmProvider implements LlmProvider {
  name = "mock";
  private env: NodeJS.ProcessEnv | Record<string, string | undefined>;

  constructor(env: NodeJS.ProcessEnv | Record<string, string | undefined> = process.env) {
    this.env = env;
  }

  async complete(input: { system: string; messages: Array<{ role: "user" | "assistant"; content: string }> }): Promise<AiCompletion> {
    const last = [...input.messages].reverse().find((m) => m.role === "user")?.content ?? "";
    const content = mockTutorReply(last, input.messages.length);
    const tokensIn = Math.ceil(last.length / 4);
    const tokensOut = Math.ceil(content.length / 4);
    return {
      content,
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

  // Mock is opt-in for local development only. A configured production chat
  // must never silently fall back to canned answers.
  if (provider === "mock" || provider === "offline") return new MockLlmProvider(env);

  if (["cloudflare", "openai", "openai-compatible"].includes(provider)) {
    const baseUrl = openAiCompatibleBaseUrl(env);
    if (!baseUrl) {
      throw new Error("Для реального AI-чата укажите AI_BASE_URL или CLOUDFLARE_ACCOUNT_ID");
    }
    if (!env.AI_API_KEY) {
      throw new Error("AI_API_KEY не настроен — AI-чат недоступен");
    }
    return new OpenAiCompatibleLlmProvider({
      apiKey: env.AI_API_KEY,
      model: env.AI_MODEL ?? (provider === "cloudflare" ? "@cf/meta/llama-3.2-3b-instruct" : "gpt-4o-mini"),
      baseUrl,
      neuronsPer1kTokens: Number(env.AI_NEURONS_PER_1K_TOKENS ?? DEFAULT_NEURONS_PER_1K_TOKENS),
      maxTokens: Number(env.AI_MAX_TOKENS ?? 1800),
    });
  }

  throw new Error(`Неизвестный AI_PROVIDER: ${provider}`);
}
