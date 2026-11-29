"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "./db";
import { getCurrentUser } from "./auth";
import { getLessonPath } from "./lesson-path";

export async function skipLessonAction(formData: FormData): Promise<void> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const lessonId = String(formData.get("lessonId") ?? "");
  if (!lessonId) redirect("/app");

  const lesson = await prisma.lesson.findUnique({
    where: { id: lessonId, published: true },
    include: { module: { select: { courseId: true } } },
  });
  if (!lesson) redirect("/app");

  const { assertCourseAccess } = await import("./billing");
  await assertCourseAccess(user.id, lesson.module.courseId);

  await prisma.lessonProgress.upsert({
    where: { userId_lessonId: { userId: user.id, lessonId } },
    update: { status: "SKIPPED", score: 0, completedAt: null },
    create: { userId: user.id, lessonId, status: "SKIPPED", score: 0, completedAt: null },
  });

  revalidatePath(`/app/lessons/${lessonId}`);
  revalidatePath("/app");
  revalidatePath("/miniapp");

  const { steps } = await getLessonPath(user.id);
  const index = steps.findIndex((step) => step.id === lessonId);
  const open = (step: (typeof steps)[number]) =>
    step.status === "NOT_STARTED" || step.status === "IN_PROGRESS";
  const next = steps.slice(index + 1).find(open) ?? steps.find(open) ?? null;

  // The Mini App stays inside Telegram; the cabinet follows the branch.
  if (String(formData.get("returnTo") ?? "") === "/miniapp") redirect("/miniapp");
  redirect(next ? `/app/lessons/${next.id}` : "/app");
}
