import type { AiCompletion, LlmProvider } from "./provider";

type OpenAiCompatibleOpts = {
  apiKey?: string;
  model?: string;
  baseUrl: string;
  neuronsPer1kTokens?: number;
  maxTokens?: number;
};

export class OpenAiCompatibleLlmProvider implements LlmProvider {
  name: string;
  private apiKey: string;
  private model: string;
  private baseUrl: string;
  private rate: number;
  private maxTokens: number;

  constructor(opts: OpenAiCompatibleOpts) {
    this.apiKey = opts.apiKey ?? "";
    this.model = opts.model ?? "gpt-4o-mini";
    this.baseUrl = opts.baseUrl.replace(/\/$/, "");
    const rate = Number(opts.neuronsPer1kTokens ?? 25);
    this.rate = Number.isFinite(rate) ? Math.max(rate, 0) : 25;
    const maxTokens = Number(opts.maxTokens ?? 1800);
    this.maxTokens = Number.isFinite(maxTokens) && maxTokens > 0 ? Math.floor(maxTokens) : 1800;
    this.name = this.baseUrl.includes("cloudflare") ? "cloudflare" : "openai";
  }

  async complete(input: { system: string; messages: Array<{ role: "user" | "assistant"; content: string }>; maxTokens?: number }): Promise<AiCompletion> {
    if (!this.apiKey) throw new Error("AI_API_KEY не настроен. Укажите его в окружении.");

    const messages = [
      { role: "system", content: input.system },
      ...input.messages.map((m) => ({ role: m.role === "assistant" ? "assistant" : "user", content: m.content })),
    ];

    const res = await fetch(`${this.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "content-type": "application/json; charset=utf-8",
        authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        model: this.model,
        messages,
        temperature: 0.7,
        max_tokens: Math.max(1, Math.floor(input.maxTokens ?? this.maxTokens)),
      }),
    });

    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      throw new Error(`AI provider error ${res.status}: ${detail.slice(0, 300)}`);
    }

    const data = (await res.json()) as any;
    const content = String(data?.choices?.[0]?.message?.content ?? "").trim();
    if (!content) throw new Error("AI provider вернул пустой ответ");

    const usage = data?.usage ?? {};
    const tokensIn = Number(usage.prompt_tokens ?? 0) || 0;
    const tokensOut = Number(usage.completion_tokens ?? 0) || 0;
    const totalTokens = Number(usage.total_tokens ?? tokensIn + tokensOut) || 0;
    const reported = Number(usage.neurons ?? usage.neurons_used ?? 0) || 0;
    const neurons = reported > 0 ? reported : (totalTokens * this.rate) / 1000;

    return { content, tokensIn, tokensOut, neurons, raw: data };
  }
}
