import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { Prisma, prisma } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"] as const;
const MINUTES = [10, 15, 20, 30, 45, 60] as const;

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Требуется авторизация" }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const skip = body?.skip === true;
  let level: string | undefined;
  let goal: string | undefined;
  let minutes: number | undefined;

  if (!skip) {
    level = String(body?.level ?? "");
    goal = String(body?.goal ?? "").trim();
    minutes = Number(body?.studyMinutesPerDay);
    if (!LEVELS.includes(level as (typeof LEVELS)[number])) {
      return NextResponse.json({ error: "Выберите уровень" }, { status: 400 });
    }
    if (!goal || goal.length > 80) {
      return NextResponse.json({ error: "Выберите цель" }, { status: 400 });
    }
    if (!MINUTES.includes(minutes as (typeof MINUTES)[number])) {
      return NextResponse.json({ error: "Выберите время занятий" }, { status: 400 });
    }
  }

  const profile = await prisma.profile.update({
    where: { userId: user.id },
    data: {
      ...(skip
        ? {}
        : {
            level: level as (typeof LEVELS)[number],
            goal,
            studyMinutesPerDay: minutes as (typeof MINUTES)[number],
          }),
      onboardingCompletedAt: new Date(),
      onboardingStep: null,
      onboardingDraft: Prisma.DbNull,
    },
  });

  return NextResponse.json({
    ok: true,
    profile: {
      level: profile.level,
      goal: profile.goal,
      studyMinutesPerDay: profile.studyMinutesPerDay,
      onboardingCompleted: Boolean(profile.onboardingCompletedAt),
    },
  });
}
