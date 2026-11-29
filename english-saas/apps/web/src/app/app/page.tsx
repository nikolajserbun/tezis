import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { logoutAction } from "@/lib/actions";
import { Mascot } from "@/components/Mascot";
import { PlayHeader } from "@/components/PlayHeader";
import { PlayFooter } from "@/components/PlayFooter";

export default async function LearnerDashboardPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const courses = await prisma.course.findMany({
    where: { published: true },
    include: { modules: { include: { lessons: { where: { published: true }, orderBy: { order: "asc" } } }, orderBy: { order: "asc" } } },
    orderBy: { createdAt: "asc" },
  });
  const progress = await prisma.lessonProgress.findMany({ where: { userId: user.id } });
  const completed = new Set(progress.filter((p) => p.status === "COMPLETED").map((p) => p.lessonId));
  const streak = (await prisma.streak.findUnique({ where: { userId: user.id } }))?.current ?? 0;

  return (
    <main className="play" id="top">
      <PlayHeader
        links={[
          { href: "#path", label: "Путь" },
          { href: "#lesson", label: "Урок" },
          { href: "/app/billing", label: "Тарифы" },
        ]}
        actions={
          <>
            <a href="/app/profile" className="play-nav-login">Профиль</a>
            <form action={logoutAction}><button type="submit" className="play-nav-cta">Выйти</button></form>
          </>
        }
      />

      <section className="play-section wrap" id="lesson">
        <div className="app-play-hello">
          <div><span>Кабинет ученика</span><h1>Привет, {user.name ?? user.email}!</h1></div>
          <Mascot mood="cheer" className="app-play-hello-mascot" />
        </div>
        <div className="play-section-head"><p>Продолжайте обучение — каждый верный ответ приближает к цели.</p></div>
      </section>

      <section className="play-section wrap play-benefits">
        <div className="play-benefit">
          <span className="play-benefit-icon">✓</span>
          <h3>Пройдено уроков</h3>
          <p><b>{completed.size}</b> из уроков курсов отмечены как завершённые.</p>
        </div>
        <div className="play-benefit">
          <span className="play-benefit-icon">🔥</span>
          <h3>Серия</h3>
          <p><b>{streak} дней</b> подряд. Возвращайтесь каждый день, чтобы не сбить серию.</p>
        </div>
        <div className="play-benefit">
          <span className="play-benefit-icon">🎯</span>
          <h3>Роль</h3>
          <p><b>{user.role}</b>. Тариф и статус подписки — в разделе «Подписка».</p>
        </div>
      </section>

      <section className="play-section wrap" id="path">
        <div className="play-section-head">
          <h2>Ваш путь</h2>
          <p>Курсы, модули и уроки. Откройте урок, чтобы выполнить упражнения.</p>
        </div>
        <div className="play-list">
          {courses.map((course) => (
            <article key={course.id} className="play-plan">
              <div className="play-lesson-top">
                <h3>{course.title}</h3>
                <span className="play-art-label">{course.level}</span>
              </div>
              <div className="play-section-head"><p>{course.description}</p></div>
              <div className="play-list">
                {course.modules.map((module) => (
                  <div key={module.id}>
                    <div className="play-art-label">{module.order}. {module.title}</div>
                    <div className="play-list">
                      {module.lessons.map((lesson) => (
                        <a key={lesson.id} href={`/app/lessons/${lesson.id}`} className="play-list-item">
                          <span>{lesson.order}. {lesson.title}</span>
                          <small>{completed.has(lesson.id) ? "Пройден" : "Не пройден"} · {lesson.estimatedMinutes} мин →</small>
                        </a>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </article>
          ))}
          {courses.length === 0 && (
            <div className="play-lesson-side"><h3>Пока нет опубликованных курсов</h3><p>Добавьте их в админке — здесь появится ваш путь.</p></div>
          )}
        </div>
      </section>

      <section className="play-mini wrap">
        <div className="play-mini-visual">
          <div className="play-mini-card"><span>Следующий шаг</span><strong>Продолжить путь</strong><i><em /></i></div>
          <Mascot className="play-mini-mascot" />
        </div>
        <div className="play-mini-copy">
          <h2>Учитесь в Telegram</h2>
          <p>Today, урок, AI-чат, практика речи и прогресс — в Mini App внутри чата.</p>
          <a href="/miniapp" className="play-btn play-btn--primary">Открыть Mini App</a>
        </div>
      </section>

      <PlayFooter />
    </main>
  );
}
