import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { logoutAction } from "@/lib/actions";
import { getLessonPath } from "@/lib/lesson-path";
import { getUsageSummary } from "@/lib/billing";
import { Mascot } from "@/components/Mascot";
import { PlayHeader } from "@/components/PlayHeader";
import { PlayFooter } from "@/components/PlayFooter";
import { LessonPath } from "@/components/LessonPath";

export default async function LearnerDashboardPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const [{ steps, current }, streakRow, usage] = await Promise.all([
    getLessonPath(user.id),
    prisma.streak.findUnique({ where: { userId: user.id } }),
    getUsageSummary(user.id),
  ]);
  const completedCount = steps.filter((step) => step.status === "COMPLETED").length;
  const skippedCount = steps.filter((step) => step.status === "SKIPPED").length;
  const streak = streakRow?.current ?? 0;

  return (
    <main className="play" id="top">
      <PlayHeader
        links={[
          { href: "#path", label: "Ветка" },
          { href: "#lesson", label: "Урок" },
          { href: "/app/billing", label: "Тарифы" },
        ]}
        actions={
          <>
            <a href="/miniapp?tab=chat" className="play-nav-login">AI-чат</a>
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
        <div className="play-section-head"><p>Учимся по шагам: сначала буквы, потом слова, потом первая грамматика.</p></div>
        {current && (
          <div className="play-hero-actions">
            <a href={current.href} className="play-btn play-btn--primary">Продолжить: {current.title}</a>
          </div>
        )}
      </section>

      <section className="play-section wrap play-benefits">
        <div className="play-benefit">
          <span className="play-benefit-icon">✓</span>
          <h3>Пройдено уроков</h3>
          <p><b>{completedCount}</b> из {steps.length} уроков ветки.</p>
        </div>
        <div className="play-benefit">
          <span className="play-benefit-icon">→</span>
          <h3>Пропущено</h3>
          <p><b>{skippedCount}</b> уроков можно вернуть в любой момент.</p>
        </div>
        <div className="play-benefit">
          <span className="play-benefit-icon">🔥</span>
          <h3>Серия</h3>
          <p><b>{streak} дней</b> подряд. Возвращайтесь каждый день, чтобы не сбить серию.</p>
        </div>
        <div className="play-benefit">
          <span className="play-benefit-icon">★</span>
          <h3>Лимиты на сегодня</h3>
          <p>
            Уроков: <b>{usage.lessonsLimit === null ? "безлимит" : `${usage.lessonsUsed} / ${usage.lessonsLimit}`}</b>
            <br />Нейронов: <b>{usage.neuronsUsed.toFixed(1)} / {usage.neuronsLimit}</b>
          </p>
        </div>
      </section>

      <section className="play-section wrap" id="path">
        <div className="play-section-head">
          <h2>Ваш путь</h2>
          <p>Последовательные блоки A → B → C. Пройденный или пропущенный урок можно выбрать снова.</p>
        </div>
        <LessonPath steps={steps} />
      </section>

      <PlayFooter />
    </main>
  );
}
