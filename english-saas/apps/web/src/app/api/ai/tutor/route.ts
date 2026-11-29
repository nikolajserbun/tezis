import { NextResponse } from "next/server";
import { aiTutorRequestSchema } from "@english-saas/shared";
import { buildTutorSystemPrompt, createLlmProvider } from "@english-saas/integrations";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { z } from "zod";

const bodySchema = aiTutorRequestSchema.extend({ conversationId: z.string().optional() });

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => null);
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request", issues: parsed.error.flatten() }, { status: 400 });
  }

  const { assertDailyQuota } = await import("@/lib/billing");
  let quota;
  try {
    quota = await assertDailyQuota(user.id, "tutor_message");
  } catch (e: any) {
    return NextResponse.json({ error: e.message, ...(e.meta ?? {}) }, { status: e.status ?? 402 });
  }

  const conversation = parsed.data.conversationId
    ? await prisma.aiConversation.findFirst({ where: { id: parsed.data.conversationId, userId: user.id }, include: { messages: { orderBy: { createdAt: "asc" }, take: 20 } } })
    : await prisma.aiConversation.create({ data: { userId: user.id, lessonId: parsed.data.lessonId, title: parsed.data.message.slice(0, 60) }, include: { messages: true } });
  if (!conversation) return NextResponse.json({ error: "Conversation not found" }, { status: 404 });

  await prisma.aiMessage.create({ data: { conversationId: conversation.id, role: "user", content: parsed.data.message } });

  const provider = createLlmProvider(process.env);
  const completion = await provider.complete({
    system: buildTutorSystemPrompt(parsed.data),
    messages: [...conversation.messages.map((m) => ({ role: m.role as "user" | "assistant", content: m.content })), { role: "user" as const, content: parsed.data.message }],
  });

  await prisma.aiMessage.create({ data: { conversationId: conversation.id, role: "assistant", content: completion.content, tokensIn: completion.tokensIn, tokensOut: completion.tokensOut, metadata: { provider: provider.name } as any } });
  await prisma.aiUsageLedger.create({ data: { userId: user.id, feature: "tutor_message", units: 1, metadata: { planCode: quota.planCode, used: quota.used + 1, limit: quota.limit, conversationId: conversation.id } } });

  return NextResponse.json({ ok: true, provider: provider.name, message: completion.content, conversationId: conversation.id, usage: { tokensIn: completion.tokensIn, tokensOut: completion.tokensOut }, limit: quota.limit, used: quota.used + 1, planCode: quota.planCode });
}
