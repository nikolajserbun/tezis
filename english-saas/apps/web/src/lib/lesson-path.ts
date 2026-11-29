import type { LessonPathStep } from "@/components/LessonPath";
import { prisma } from "./db";

export type LessonPath = {
  steps: LessonPathStep[];
  current: LessonPathStep | null;
};

export async function getLessonPath(userId: string): Promise<LessonPath> {
  const [lessons, progressRows] = await Promise.all([
    prisma.lesson.findMany({
      where: { published: true },
      orderBy: [{ module: { order: "asc" } }, { order: "asc" }],
      select: {
        id: true,
        order: true,
        title: true,
        estimatedMinutes: true,
      },
    }),
    prisma.lessonProgress.findMany({
      where: { userId },
      select: { lessonId: true, status: true, score: true },
    }),
  ]);

  const progress = new Map(progressRows.map((row) => [row.lessonId, row]));
  const steps: LessonPathStep[] = lessons.map((lesson) => {
    const row = progress.get(lesson.id);
    return {
      id: lesson.id,
      order: lesson.order,
      title: lesson.title,
      href: `/app/lessons/${lesson.id}`,
      status: row?.status ?? "NOT_STARTED",
      score: row?.score ?? 0,
      minutes: lesson.estimatedMinutes,
    };
  });

  const current =
    steps.find((step) => step.status === "NOT_STARTED" || step.status === "IN_PROGRESS") ?? null;

  return { steps, current };
}
