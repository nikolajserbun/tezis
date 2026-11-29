import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { ExerciseCard } from "@/components/ExerciseCard";
import { submitAnswerAction } from "@/lib/submit-answer";
import { skipLessonAction } from "@/lib/skip-lesson";
import { getUserPlanCode, getUsageSummary, planRank, requiredPlanForLevel } from "@/lib/billing";
import { LessonContent } from "@/components/LessonContent";
import { Mascot } from "@/components/Mascot";
import { PlayHeader } from "@/components/PlayHeader";
import { PlayFooter } from "@/components/PlayFooter";

export default async function LessonPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ limit?: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const { id } = await params;
  const { limit } = await searchParams;
  const lesson = await prisma.lesson.findUnique({
    where: { id },
    include: { module: { include: { course: true } }, exercises: { where: { isActive: true }, orderBy: { order: "asc" }, include: { attempts: { where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 1 } } } },
  });
  if (!lesson) notFound();
  const planCode = await getUserPlanCode(user.id);
  const required = requiredPlanForLevel(lesson.module.course.level);
  const locked = planRank(planCode) < planRank(required);
  const progress = await prisma.lessonProgress.findUnique({ where: { userId_lessonId: { userId: user.id, lessonId: lesson.id } } });
  const usage = await getUsageSummary(user.id);
  const lessonLimitReached = usage.lessonsLimit !== null && usage.lessonsLeft === 0;

  return (
    <main className="play" id="top">
      <PlayHeader
        links={[
          { href: "/app", label: "Путь" },
          { href: "/miniapp?tab=chat", label: "AI-чат" },
          { href: "/app/billing", label: "Тарифы" },
        ]}
        actions={<a href="/app" className="play-nav-cta">К кабинету</a>}
      />

      <section className="play-section wrap">
        <div className="app-play-hello">
          <div>
            <span>{lesson.module.course.title} / {lesson.module.title}</span>
            <h1>{lesson.title}</h1>
          </div>
          <Mascot mood={locked ? "oops" : "cheer"} className="app-play-hello-mascot" />
        </div>
        <p>{lesson.summary}</p>
        {(limit === "lesson" || lessonLimitReached) && (
          <div className="play-form-error" role="alert">
            Лимит уроков на сегодня исчерпан. Повторите завтра в 00:00 по Москве или откройте тариф с большим лимитом. <a href="/app/billing">Тарифы</a>
          </div>
        )}
        <div className="play-art-card">
          <span className="play-art-label">Статус урока</span>
          <div className="play-list-item">
            <span>Прогресс: <b>{progress?.status ?? "NOT_STARTED"}</b></span>
            <small>Баллы: {progress?.score ?? 0} · План: {planCode}</small>
            <small>
              Уроков сегодня: <b>{usage.lessonsLimit === null ? "безлимит" : `${usage.lessonsUsed} / ${usage.lessonsLimit}`}</b>
              {' · '}Нейронов: <b>{usage.neuronsUsed.toFixed(1)} / {usage.neuronsLimit}</b>
            </small>
          </div>
          {!locked && (
            <form action={skipLessonAction} className="lesson-skip-form">
              <input type="hidden" name="lessonId" value={lesson.id} />
              <button type="submit" className="play-btn">Пропустить урок →</button>
            </form>
          )}
        </div>
        <LessonContent content={lesson.content} />
        {locked && (
          <div className="play-lesson-side">
            <Mascot mood="oops" className="play-lesson-mascot" />
            <h3>Нужен тариф {required} и выше</h3>
            <p>Ваш текущий план: {planCode}. Откройте тарифы, чтобы разблокировать курс.</p>
            <a href="/app/billing" className="play-btn play-btn--primary">Открыть тарифы</a>
          </div>
        )}
      </section>

      <section className="play-section wrap">
        <div className="play-section-head">
          <h2>Упражнения</h2>
          <p>Отвечайте по одному — после каждого ответа сразу видно результат.</p>
        </div>
        <div className="play-list">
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
          {lesson.exercises.length === 0 && (
            <div className="play-lesson-side"><h3>В уроке пока нет упражнений</h3><p>Добавьте их в админке.</p></div>
          )}
        </div>
      </section>

      <PlayFooter />
    </main>
  );
}
