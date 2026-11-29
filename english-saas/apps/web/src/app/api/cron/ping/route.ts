import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

// Supabase Free приостанавливает проект после 1 недели без активности.
// Vercel Cron вызывает этот маршрут раз в день, чтобы держать БД активной.
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const authorized = secret && request.headers.get("authorization") === `Bearer ${secret}`;
  if (!authorized) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }

  await prisma.$executeRaw`UPDATE "Plan" SET "updatedAt" = now() WHERE "code" = 'FREE'`;

  return NextResponse.json({ ok: true, service: "db-ping", ts: new Date().toISOString() });
}
