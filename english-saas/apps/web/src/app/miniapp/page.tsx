import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { MiniAppClient } from "./miniapp-client";

export type CompletedLesson = {
  id: string;
  title: string;
  order: number;
  href: string;
  score: number;
  minutes: number;
};

export type CompletedModule = { id: string; title: string; order: number; lessons: CompletedLesson[] };
export type CompletedCourse = { id: string; title: string; level: string; modules: CompletedModule[] };

export default async function MiniAppPage() {
  const user = await getCurrentUser();
  const [lesson, progressRows] = await Promise.all([
    prisma.lesson.findFirst({
      where: { published: true },
      orderBy: { order: "asc" },
      select: { id: true, title: true },
    }),
    user
      ? prisma.lessonProgress.findMany({
          where: { userId: user.id, status: "COMPLETED" },
          select: {
            score: true,
            lesson: {
              select: {
                id: true,
                title: true,
                order: true,
                estimatedMinutes: true,
                module: {
                  select: { id: true, title: true, order: true, course: { select: { id: true, title: true, level: true } } },
                },
              },
            },
          },
        })
      : Promise.resolve([]),
  ]);

  const courses = new Map<string, CompletedCourse>();
  for (const row of progressRows) {
    const l = row.lesson;
    const c = l.module.course;
    const m = l.module;

    let course = courses.get(c.id);
    if (!course) {
      course = { id: c.id, title: c.title, level: c.level, modules: [] };
      courses.set(c.id, course);
    }
    let module = course.modules.find((item) => item.id === m.id);
    if (!module) {
      module = { id: m.id, title: m.title, order: m.order, lessons: [] };
      course.modules.push(module);
    }
    module.lessons.push({
      id: l.id,
      title: l.title,
      order: l.order,
      href: `/app/lessons/${l.id}`,
      score: row.score,
      minutes: l.estimatedMinutes,
    });
  }

  const completedTree = [...courses.values()]
    .map((course) => ({
      ...course,
      modules: course.modules
        .map((module) => ({ ...module, lessons: module.lessons.sort((a, b) => a.order - b.order) }))
        .sort((a, b) => a.order - b.order),
    }))
    .sort((a, b) => a.title.localeCompare(b.title, "ru"));

  const botUsername = process.env.TELEGRAM_BOT_USERNAME?.replace(/^@/, "") ?? "";
  const base = process.env.WEB_URL?.replace(/\/$/, "") ?? "";
  const telegramAuthUrl = botUsername
    ? `${base}/api/telegram/widget?next=${encodeURIComponent("/miniapp")}`
    : "";

  return (
    <main className="play-mini-page">
      <div className="mini-stage-bg mini-stage-bg--play" aria-hidden="true">
        <span />
        <span />
      </div>
      <div className="play-mini-shell">
        <MiniAppClient
          initialUser={user ? {
            id: user.id,
            name: user.name,
            email: user.email,
            role: user.role,
            onboardingCompleted: Boolean(user.profile?.onboardingCompletedAt),
            level: user.profile?.level ?? "A1",
            goal: user.profile?.goal ?? null,
            studyMinutesPerDay: user.profile?.studyMinutesPerDay ?? 15,
          } : null}
          lessonHref={lesson ? `/app/lessons/${lesson.id}` : "/app"}
          lessonTitle={lesson?.title ?? "Первый урок"}
          completedTree={completedTree}
          botUsername={botUsername}
          telegramAuthUrl={telegramAuthUrl}
        />
      </div>
    </main>
  );
}
