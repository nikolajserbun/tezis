"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { prisma } from "./db";
import { getCurrentUser } from "./auth";
import { parseExercisePayload, scoreExercise } from "./exercise";

export async function submitAnswerAction(formData: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const lessonId = String(formData.get("lessonId") ?? "");
  const exerciseId = String(formData.get("exerciseId") ?? "");
  const rawAnswer = String(formData.get("answer") ?? "{}");
  let answer: unknown;
  try { answer = JSON.parse(rawAnswer); } catch { answer = { value: rawAnswer }; }

  const exercise = await prisma.exercise.findFirst({
    where: { id: exerciseId, isActive: true },
    include: { lesson: { include: { module: { select: { courseId: true } } } } },
  });
  if (!exercise) return;
  const { assertCourseAccess, consumeLessonCompletion } = await import("./billing");
  await assertCourseAccess(user.id, exercise.lesson.module.courseId);
  const payload = parseExercisePayload(exercise.payload);
  const { isCorrect, score } = scoreExercise(payload, answer, exercise.points);

  const lessonExercises = await prisma.exercise.findMany({ where: { lessonId, isActive: true }, select: { id: true, points: true } });
  const existingAttempts = await prisma.exerciseAttempt.findMany({
    where: { userId: user.id, exerciseId: { in: lessonExercises.map((e) => e.id) } },
    orderBy: { createdAt: "desc" },
  });
  const bestBefore = new Map<string, number>();
  for (const a of existingAttempts) if (!bestBefore.has(a.exerciseId)) bestBefore.set(a.exerciseId, a.score);
  const previousProgress = await prisma.lessonProgress.findUnique({
    where: { userId_lessonId: { userId: user.id, lessonId } },
    select: { status: true },
  });
  const wouldComplete =
    previousProgress?.status !== "COMPLETED" &&
    lessonExercises.every((e) => e.id === exerciseId || bestBefore.has(e.id));

  if (wouldComplete) {
    try {
      await consumeLessonCompletion(user.id);
    } catch {
      redirect(`/app/lessons/${lessonId}?limit=lesson`);
    }
  }

  await prisma.exerciseAttempt.create({
    data: { userId: user.id, exerciseId, answer: answer as any, isCorrect, score },
  });

  const attempts = await prisma.exerciseAttempt.findMany({
    where: { userId: user.id, exerciseId: { in: lessonExercises.map((e) => e.id) } },
    orderBy: { createdAt: "desc" },
  });
  const best = new Map<string, number>();
  for (const a of attempts) if (!best.has(a.exerciseId)) best.set(a.exerciseId, a.score);
  const total = [...best.values()].reduce((s, n) => s + n, 0);
  const allAnswered = lessonExercises.every((e) => best.has(e.id));

  await prisma.lessonProgress.upsert({
    where: { userId_lessonId: { userId: user.id, lessonId } },
    update: { status: allAnswered ? "COMPLETED" : "IN_PROGRESS", score: total, completedAt: allAnswered ? new Date() : null },
    create: { userId: user.id, lessonId, status: allAnswered ? "COMPLETED" : "IN_PROGRESS", score: total, completedAt: allAnswered ? new Date() : null },
  });
  const prevStreak = await prisma.streak.findUnique({ where: { userId: user.id } });
  const today = new Date(); today.setHours(0,0,0,0);
  const last = prevStreak?.lastActiveDate ? new Date(prevStreak.lastActiveDate) : null;
  if (last) last.setHours(0,0,0,0);
  const diffDays = last ? Math.round((today.getTime() - last.getTime()) / 86400000) : null;
  const current = diffDays === 0 ? (prevStreak?.current ?? 1) : diffDays === 1 ? (prevStreak?.current ?? 0) + 1 : 1;
  const longest = Math.max(prevStreak?.longest ?? 0, current);
  await prisma.streak.upsert({
    where: { userId: user.id },
    update: { current, longest, lastActiveDate: new Date() },
    create: { userId: user.id, current, longest, lastActiveDate: new Date() },
  });

  revalidatePath(`/app/lessons/${lessonId}`);
  revalidatePath("/app");
}
