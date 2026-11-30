import { NextResponse } from "next/server";
import { aiChatRequestSchema } from "@english-saas/shared";
import { createLlmProvider, estimateNeurons, tutorSystemPrompt } from "@english-saas/integrations";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { moscowDay, planLimits, USAGE_FEATURE, getUserPlanCode } from "@/lib/billing";

async function ownConversation(userId: string, conversationId?: string) {
  if (conversationId) {
    return prisma.aiConversation.findFirst({ where: { id: conversationId, userId } });
  }
  return prisma.aiConversation.findFirst({ where: { userId }, orderBy: { updatedAt: "desc" } });
}

function mapMessages(messages: Array<{ id: string; role: string; content: string; createdAt: Date }>) {
  return messages.map((m) => ({ id: m.id, role: m.role as "user" | "assistant", content: m.content, createdAt: m.createdAt.toISOString() }));
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const conversation = await ownConversation(user.id);
  if (!conversation) return NextResponse.json({ conversationId: null, messages: [] });
  const messages = await prisma.aiMessage.findMany({
    where: { conversationId: conversation.id },
    orderBy: { createdAt: "asc" },
    take: 50,
  });
  return NextResponse.json({ conversationId: conversation.id, messages: mapMessages(messages) });
}

export async function DELETE(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const conversationId = new URL(request.url).searchParams.get("conversationId") ?? undefined;
  const conversation = await ownConversation(user.id, conversationId);
  if (!conversation) return NextResponse.json({ ok: true, deleted: 0 });
  const result = await prisma.aiMessage.deleteMany({ where: { conversationId: conversation.id } });
  return NextResponse.json({ ok: true, deleted: result.count });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => null);
  const parsed = aiChatRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request", issues: parsed.error.flatten() }, { status: 400 });
  }

  const planCode = await getUserPlanCode(user.id);
  const limit = (await planLimits(planCode, user.id)).neuronsPerDay;
  if (limit <= 0) {
    return NextResponse.json({ error: "На бесплатном тарифе AI-чат недоступен. Оформите Stars-подписку.", planCode, limit: 0 }, { status: 402 });
  }

  const conversation =
    (await ownConversation(user.id, parsed.data.conversationId)) ??
    (await prisma.aiConversation.create({ data: { userId: user.id, title: "AI-репетитор" } }));

  const history = await prisma.aiMessage.findMany({
    where: { conversationId: conversation.id },
    orderBy: { createdAt: "asc" },
    take: 8,
  });

  try {
    const provider = createLlmProvider(process.env);
    const result = await prisma.$transaction(async (tx) => {
      // Serialize Neuron spending for this user for the whole provider call.
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${user.id} FOR UPDATE`;
      const day = moscowDay();
      const usageRow = await tx.dailyUsage.findUnique({
        where: { userId_day_feature: { userId: user.id, day, feature: USAGE_FEATURE.NEURONS } },
      });
      const usedBefore = usageRow?.amount ?? 0;
      const left = Math.max(limit - usedBefore, 0);
      if (left <= 0) {
        throw Object.assign(new Error("Лимит нейронов на сегодня исчерпан"), {
          status: 402,
          meta: { limit, used: usedBefore, planCode },
        });
      }

      await tx.aiMessage.create({
        data: { conversationId: conversation.id, role: "user", content: parsed.data.message },
      });

      const completion = await provider.complete({
        system: tutorSystemPrompt(),
        messages: [
          ...history.map((m) => ({ role: m.role as "user" | "assistant", content: m.content })),
          { role: "user" as const, content: parsed.data.message },
        ],
      });
      const tokens = (completion.tokensIn ?? 0) + (completion.tokensOut ?? 0);
      const spent = completion.neurons ?? estimateNeurons(tokens, process.env);
      const charged = Math.min(Math.max(spent, 0), left);

      await tx.dailyUsage.upsert({
        where: { userId_day_feature: { userId: user.id, day, feature: USAGE_FEATURE.NEURONS } },
        create: { userId: user.id, day, feature: USAGE_FEATURE.NEURONS, amount: charged },
        update: { amount: { increment: charged } },
      });

      const answer = await tx.aiMessage.create({
        data: {
          conversationId: conversation.id,
          role: "assistant",
          content: completion.content,
          tokensIn: completion.tokensIn,
          tokensOut: completion.tokensOut,
          metadata: { provider: provider.name, neurons: charged } as any,
        },
      });

      await tx.aiUsageLedger.create({
        data: {
          userId: user.id,
          feature: "tutor_message",
          units: 1,
          metadata: { provider: provider.name, neurons: charged, conversationId: conversation.id } as any,
        },
      });

      return {
        answer,
        charged,
        used: usedBefore + charged,
        left: Math.max(left - charged, 0),
      };
    }, { timeout: 180000 });

    return NextResponse.json({
      ok: true,
      provider: provider.name,
      conversationId: conversation.id,
      message: {
        id: result.answer.id,
        role: "assistant",
        content: result.answer.content,
        createdAt: result.answer.createdAt.toISOString(),
      },
      usage: {
        neurons: result.charged,
        used: result.used,
        left: result.left,
        limit,
        planCode,
      },
    });
  } catch (e: any) {
    const status = typeof e?.status === "number" ? e.status : 502;
    return NextResponse.json({ error: e?.message ?? "AI-провайдер недоступен", ...(e?.meta ?? {}) }, { status });
  }
}
