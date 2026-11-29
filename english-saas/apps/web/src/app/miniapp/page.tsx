import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { MiniAppClient } from "./miniapp-client";

export default async function MiniAppPage() {
  const user = await getCurrentUser();
  const lesson = await prisma.lesson.findFirst({
    where: { published: true },
    orderBy: { order: "asc" },
    select: { id: true, title: true },
  });

  return (
    <main className="play-mini-page">
      <div className="mini-stage-bg mini-stage-bg--play" aria-hidden="true">
        <span />
        <span />
      </div>
      <div className="play-mini-shell">
        <MiniAppClient
          initialUser={user ? { id: user.id, name: user.name, email: user.email, role: user.role } : null}
          lessonHref={lesson ? `/app/lessons/${lesson.id}` : "/app"}
          lessonTitle={lesson?.title ?? "Первый урок"}
        />
      </div>
    </main>
  );
}
