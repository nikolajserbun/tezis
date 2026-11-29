import { webhookCallback } from "grammy";
import { createBot } from "@english-saas/bot";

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
  return getHandler()(request);
}

export async function GET() {
  return Response.json({ ok: true, service: "telegram-webhook" });
}
