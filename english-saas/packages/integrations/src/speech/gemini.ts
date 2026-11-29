import type { SpeechAssessmentResult } from "@english-saas/shared";
import type { PronunciationAssessmentProvider, SttProvider } from "./provider.js";

type GeminiOpts = { apiKey?: string; model?: string; baseUrl?: string };

async function fetchAsBase64(audioUrl: string): Promise<{ data: string; mimeType: string }> {
  if (audioUrl.startsWith("data:")) {
    const m = audioUrl.match(/^data:([^;]+);base64,(.+)$/);
    if (!m) throw new Error("Invalid data URL");
    return { mimeType: m[1], data: m[2] };
  }
  const res = await fetch(audioUrl);
  if (!res.ok) throw new Error(`Failed to fetch audio: ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  const mimeType = res.headers.get("content-type")?.split(";")[0] || "audio/webm";
  return { data: buf.toString("base64"), mimeType };
}

function extractJson(text: string): any {
  const m = text.match(/\{[\s\S]*\}/);
  if (!m) throw new Error("Model did not return JSON");
  return JSON.parse(m[0]);
}

export class GeminiSpeechProvider implements SttProvider, PronunciationAssessmentProvider {
  name = "gemini";
  private apiKey: string;
  private model: string;
  private baseUrl: string;

  constructor(opts: GeminiOpts) {
    this.apiKey = opts.apiKey ?? "";
    this.model = opts.model ?? "gemini-2.0-flash";
    this.baseUrl = (opts.baseUrl ?? "https://generativelanguage.googleapis.com/v1beta").replace(/\/$/, "");
  }

  private async generate(parts: any[], system: string) {
    if (!this.apiKey) throw new Error("GEMINI_API_KEY/AI_API_KEY is not configured");
    const res = await fetch(`${this.baseUrl}/models/${this.model}:generateContent?key=${this.apiKey}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: "user", parts }],
        generationConfig: { temperature: 0.2, maxOutputTokens: 800, responseMimeType: "application/json" },
      }),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new Error(`Gemini speech error ${res.status}: ${text.slice(0, 300)}`);
    }
    const data = (await res.json()) as any;
    const text = data?.candidates?.[0]?.content?.parts?.map((p: any) => p.text ?? "").join("") ?? "";
    return { text, raw: data };
  }

  async transcribe(input: { audioUrl: string; locale?: string }): Promise<{ transcript: string; raw?: unknown }> {
    const audio = await fetchAsBase64(input.audioUrl);
    const { text, raw } = await this.generate(
      [{ inlineData: { mimeType: audio.mimeType, data: audio.data } }, { text: `Transcribe this audio. Language/locale hint: ${input.locale ?? "en-US"}. Return JSON: {"transcript":"..."}` }],
      "You are a precise speech-to-text engine. Return only JSON.",
    );
    const parsed = extractJson(text);
    return { transcript: String(parsed.transcript ?? "").trim(), raw };
  }

  async assess(input: { audioUrl: string; transcript?: string; targetText?: string; locale?: string }): Promise<SpeechAssessmentResult> {
    const audio = await fetchAsBase64(input.audioUrl);
    const prompt = [
      `Assess the learner's English speech from the audio.`,
      input.targetText ? `Target phrase: ${input.targetText}` : "No target phrase provided; assess general pronunciation/fluency/accuracy.",
      input.transcript ? `Existing transcript hint: ${input.transcript}` : "",
      `Locale hint: ${input.locale ?? "en-US"}.`,
      `Return strict JSON with keys: transcript (string), pronunciationScore (0-100 number), fluencyScore (0-100 number), accuracyScore (0-100 number), feedback (string in Russian, short and actionable), issues (array of {type,message,severity where severity is low|medium|high}).`,
    ].filter(Boolean).join("\n");
    const { text, raw } = await this.generate(
      [{ inlineData: { mimeType: audio.mimeType, data: audio.data } }, { text: prompt }],
      "You are an English pronunciation coach for Russian-speaking learners. Be fair, specific, and constructive. Return only JSON.",
    );
    const parsed = extractJson(text);
    const issues = Array.isArray(parsed.issues) ? parsed.issues.map((i: any) => ({
      type: String(i?.type ?? "general"),
      message: String(i?.message ?? ""),
      severity: (["low", "medium", "high"].includes(i?.severity) ? i.severity : "medium") as "low" | "medium" | "high",
    })) : [];
    return {
      transcript: String(parsed.transcript ?? input.transcript ?? "").trim(),
      pronunciationScore: Number(parsed.pronunciationScore ?? 0),
      fluencyScore: Number(parsed.fluencyScore ?? 0),
      accuracyScore: Number(parsed.accuracyScore ?? 0),
      feedback: String(parsed.feedback ?? "Оценка выполнена."),
      issues,
      raw,
    } as SpeechAssessmentResult;
  }
}