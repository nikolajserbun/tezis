import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { ExerciseCard } from "@/components/ExerciseCard";
import { submitAnswerAction } from "@/lib/submit-answer";
import { getUserPlanCode, planRank, requiredPlanForLevel } from "@/lib/billing";

export default async function LessonPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const { id } = await params;
  const lesson = await prisma.lesson.findUnique({
    where: { id },
    include: { module: { include: { course: true } }, exercises: { orderBy: { order: "asc" }, include: { attempts: { where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 1 } } } },
  });
  if (!lesson) notFound();
  const planCode = await getUserPlanCode(user.id);
  const required = requiredPlanForLevel(lesson.module.course.level);
  const locked = planRank(planCode) < planRank(required);
  const progress = await prisma.lessonProgress.findUnique({ where: { userId_lessonId: { userId: user.id, lessonId: lesson.id } } });

  return (
    <main className="mx-auto max-w-4xl px-6 py-10">
      <p className="text-sm text-slate-500">{lesson.module.course.title} / {lesson.module.title}</p>
      <h1 className="mt-2 text-3xl font-bold">{lesson.title}</h1>
      <p className="mt-2 text-slate-600">{lesson.summary}</p>
      <div className="mt-4 rounded-xl bg-white p-4 ring-1 ring-slate-200 text-sm">Статус: <b>{progress?.status ?? "NOT_STARTED"}</b> · Баллы: <b>{progress?.score ?? 0}</b> · План: <b>{planCode}</b></div>
      {locked && (
        <div className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-amber-950">
          <div className="font-semibold">Этот урок доступен на тарифе {required} и выше</div>
          <p className="mt-1 text-sm">Ваш текущий план: {planCode}. Откройте тарифы, чтобы разблокировать курс.</p>
          <Link href="/app/billing" className="mt-3 inline-block rounded-lg bg-brand-700 px-4 py-2 text-sm font-semibold text-white no-underline">Открыть тарифы</Link>
        </div>
      )}

      <div className="mt-8 space-y-4">
        {!locked && lesson.exercises.map((ex) => (
          <ExerciseCard
            key={ex.id}
            lessonId={lesson.id}
            exercise={{
              id: ex.id,
              type: ex.type,
              prompt: ex.prompt,
              points: ex.points,
              payload: ex.payload as any,
              attempts: ex.attempts.map((a) => ({ isCorrect: a.isCorrect, score: a.score, answer: a.answer as any })),
            }}
            submitAction={submitAnswerAction}
          />
        ))}
        {lesson.exercises.length === 0 && <div className="rounded-xl bg-white p-6 ring-1 ring-slate-200 text-slate-600">В уроке пока нет упражнений.</div>}
      </div>
    </main>
  );
}
