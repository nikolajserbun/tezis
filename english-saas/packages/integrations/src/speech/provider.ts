import type { SpeechAssessmentResult } from "@english-saas/shared";
import { GeminiSpeechProvider } from "./gemini";

export interface SttProvider {
  name: string;
  transcribe(input: { audioUrl: string; locale?: string }): Promise<{ transcript: string; raw?: unknown }>;
}

export interface PronunciationAssessmentProvider {
  name: string;
  assess(input: { audioUrl: string; transcript?: string; targetText?: string; locale?: string }): Promise<SpeechAssessmentResult>;
}

export class MockSttProvider implements SttProvider {
  name = "mock-stt";
  async transcribe(_input: { audioUrl: string; locale?: string }): Promise<{ transcript: string; raw?: unknown }> {
    return { transcript: "Hello, my name is Anna." };
  }
}

export class MockPronunciationAssessmentProvider implements PronunciationAssessmentProvider {
  name = "mock-pronunciation";
  async assess(input: { audioUrl: string; transcript?: string; targetText?: string; locale?: string }): Promise<SpeechAssessmentResult> {
    const transcript = input.transcript ?? "Hello, my name is Anna.";
    const target = input.targetText ?? transcript;
    const ok = transcript.toLowerCase().trim() === target.toLowerCase().trim();
    return {
      transcript,
      pronunciationScore: ok ? 92 : 78,
      fluencyScore: ok ? 90 : 75,
      accuracyScore: ok ? 95 : 80,
      feedback: ok
        ? "Хорошее произношение. Продолжайте говорить в естественном темпе."
        : "Понятно, но есть небольшие неточности. Повторите фразу медленнее и обратите внимание на ударения.",
      issues: ok ? [] : [{ type: "accuracy", message: "Фраза отличается от целевой.", severity: "medium" }],
    };
  }
}

export function createSpeechProviders(env: NodeJS.ProcessEnv | Record<string, string | undefined> = process.env) {
  const provider = (env.SPEECH_PROVIDER ?? env.AI_PROVIDER ?? "mock").toLowerCase();
  if (provider === "gemini") {
    const gemini = new GeminiSpeechProvider({ apiKey: env.GEMINI_API_KEY ?? env.AI_API_KEY, model: env.AI_MODEL, baseUrl: env.AI_BASE_URL });
    return { stt: gemini as SttProvider, assessment: gemini as PronunciationAssessmentProvider };
  }
  return { stt: new MockSttProvider(), assessment: new MockPronunciationAssessmentProvider() };
}
