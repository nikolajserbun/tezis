import { getCurrentUser } from "@/lib/auth";
import { getLessonPath } from "@/lib/lesson-path";
import { skipLessonAction } from "@/lib/skip-lesson";
import { MiniAppClient } from "./miniapp-client";

export default async function MiniAppPage() {
  const user = await getCurrentUser();
  const { steps, current } = user
    ? await getLessonPath(user.id)
    : { steps: [], current: null };
  const botUsername = process.env.TELEGRAM_BOT_USERNAME?.replace(/^@/, "") ?? "";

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
          lessonPath={steps}
          currentLesson={current}
          skipLessonAction={skipLessonAction}
          botUsername={botUsername}
        />
      </div>
    </main>
  );
}
