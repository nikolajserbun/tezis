import { Prisma } from "@prisma/client";
import { webhookCallback } from "grammy";
import { createBot } from "@english-saas/bot";
import { prisma } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

let handler: ((request: Request) => Promise<Response>) | undefined;

function getHandler() {
  if (!handler) {
    const secretToken = process.env.TELEGRAM_WEBHOOK_SECRET;
    handler = webhookCallback(createBot(), "std/http", secretToken ? { secretToken } : undefined) as (request: Request) => Promise<Response>;
  }
  return handler;
}

export async function POST(request: Request) {
  const secretToken = process.env.TELEGRAM_WEBHOOK_SECRET;
  if (secretToken && request.headers.get("x-telegram-bot-api-secret-token") !== secretToken) {
    return Response.json({ ok: false }, { status: 401 });
  }

  try {
    const update = (await request.clone().json()) as { update_id?: number };
    if (typeof update.update_id === "number") {
      await prisma.webhookEvent.create({
        data: {
          provider: "MANUAL",
          externalEventId: `telegram-update:${update.update_id}`,
          type: "update",
          status: "PROCESSED",
          processedAt: new Date(),
          payload: update as Prisma.InputJsonValue,
        },
      });
    }
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      // Telegram retries the same update; the first delivery already handled it.
      return Response.json({ ok: true, duplicate: true });
    }
    // Malformed bodies are left to grammY so it returns its normal error.
  }

  return getHandler()(request);
}

export async function GET() {
  return Response.json({ ok: true, service: "telegram-webhook" });
}
