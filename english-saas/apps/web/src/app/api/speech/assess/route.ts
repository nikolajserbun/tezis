import { NextResponse } from "next/server";
import { z } from "zod";
import { createSpeechProviders } from "@english-saas/integrations";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { assertDailyQuota } from "@/lib/billing";
import { saveAudioInput } from "@/lib/storage";

const schema = z.object({
  audioUrl: z.string().url().optional(),
  audioDataUrl: z.string().startsWith("data:").optional(),
  targetText: z.string().optional(),
  locale: z.string().default("ru-RU"),
  exerciseId: z.string().optional(),
  durationMs: z.number().int().nonnegative().optional(),
}).refine((d) => d.audioUrl || d.audioDataUrl, { message: "audioUrl or audioDataUrl is required" });

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request", issues: parsed.error.flatten() }, { status: 400 });
  }

  let quota;
  try {
    quota = await assertDailyQuota(user.id, "speech_check");
  } catch (e: any) {
    return NextResponse.json({ error: e.message, ...(e.meta ?? {}) }, { status: e.status ?? 402 });
  }

  const saved = await saveAudioInput({ audioUrl: parsed.data.audioUrl, audioDataUrl: parsed.data.audioDataUrl, userId: user.id });
  const providerInput = parsed.data.audioDataUrl ?? (saved.audioUrl.startsWith("http") ? saved.audioUrl : new URL(saved.audioUrl, process.env.WEB_URL ?? "http://localhost:3000").toString());
  const { stt, assessment: assessmentProvider } = createSpeechProviders(process.env);
  const sttResult = await stt.transcribe({ audioUrl: providerInput, locale: parsed.data.locale });
  const assessment = await assessmentProvider.assess({
    audioUrl: providerInput,
    transcript: sttResult.transcript,
    targetText: parsed.data.targetText,
    locale: parsed.data.locale,
  });

  const submission = await prisma.speechSubmission.create({
    data: {
      userId: user.id,
      exerciseId: parsed.data.exerciseId,
      audioUrl: saved.audioUrl,
      transcript: sttResult.transcript,
      durationMs: parsed.data.durationMs,
      assessment: {
        create: {
          pronunciationScore: assessment.pronunciationScore ?? 0,
          fluencyScore: assessment.fluencyScore ?? 0,
          accuracyScore: assessment.accuracyScore ?? 0,
          feedback: assessment.feedback ?? "Оценка речи сохранена.",
          issues: (assessment.issues ?? null) as any,
          raw: assessment as any,
        },
      },
    },
    include: { assessment: true },
  });

  await prisma.aiUsageLedger.create({
    data: { userId: user.id, feature: "speech_check", units: 1, metadata: { planCode: quota.planCode, used: quota.used + 1, limit: quota.limit, submissionId: submission.id } },
  });

  return NextResponse.json({ ok: true, transcript: sttResult.transcript, assessment, submissionId: submission.id, limit: quota.limit, used: quota.used + 1, planCode: quota.planCode });
}
