import type { AiCompletion, LlmProvider } from "./provider.js";

type GeminiOpts = { apiKey?: string; model?: string; baseUrl?: string };

export class GeminiLlmProvider implements LlmProvider {
  name = "gemini";
  private apiKey: string;
  private model: string;
  private baseUrl: string;

  constructor(opts: GeminiOpts) {
    this.apiKey = opts.apiKey ?? "";
    this.model = opts.model ?? "gemini-2.0-flash";
    this.baseUrl = (opts.baseUrl ?? "https://generativelanguage.googleapis.com/v1beta").replace(/\/$/, "");
  }

  async complete(input: { system: string; messages: Array<{ role: "user" | "assistant"; content: string }>; maxTokens?: number }): Promise<AiCompletion> {
    if (!this.apiKey) throw new Error("GEMINI_API_KEY/AI_API_KEY is not configured. Set it in .env or switch AI_PROVIDER=mock.");
    const contents = input.messages.map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }],
    }));
    const res = await fetch(`${this.baseUrl}/models/${this.model}:generateContent?key=${this.apiKey}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: input.system }] },
        contents,
        generationConfig: { maxOutputTokens: input.maxTokens ?? 800, temperature: 0.7 },
      }),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new Error(`Gemini error ${res.status}: ${text.slice(0, 300)}`);
    }
    const data = (await res.json()) as any;
    const content = data?.candidates?.[0]?.content?.parts?.map((p: any) => p.text ?? "").join("").trim() ?? "";
    const usage = data?.usageMetadata;
    return {
      content: content || "Не удалось получить ответ от модели.",
      tokensIn: usage?.promptTokenCount,
      tokensOut: usage?.candidatesTokenCount,
      raw: data,
    };
  }
}