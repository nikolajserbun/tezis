import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { logoutAction } from "@/lib/actions";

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

  return (
    <main className="mx-auto max-w-6xl px-6 py-12">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Кабинет ученика</h1>
          <p className="mt-2 text-slate-600">Привет, {user.name ?? user.email}! Продолжайте обучение.</p>
        </div>
        <div className="flex gap-2">
          <Link href="/app/billing" className="rounded-lg border px-3 py-2 text-sm no-underline">Подписка</Link>
          <Link href="/app/profile" className="rounded-lg border px-3 py-2 text-sm no-underline">Профиль</Link>
          <form action={logoutAction}><button className="rounded-lg border px-3 py-2 text-sm">Выйти</button></form>
        </div>
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl bg-white p-5 ring-1 ring-slate-200"><div className="text-sm text-slate-500">Пройдено уроков</div><div className="mt-2 text-3xl font-bold">{completed.size}</div></div>
        <div className="rounded-2xl bg-white p-5 ring-1 ring-slate-200"><div className="text-sm text-slate-500">Стрик</div><div className="mt-2 text-3xl font-bold">{(await prisma.streak.findUnique({ where: { userId: user.id } }))?.current ?? 0}</div></div>
        <div className="rounded-2xl bg-white p-5 ring-1 ring-slate-200"><div className="text-sm text-slate-500">Роль</div><div className="mt-2 text-xl font-semibold">{user.role}</div></div>
      </div>

      <h2 className="mt-10 text-2xl font-semibold">Курсы</h2>
      <div className="mt-4 space-y-4">
        {courses.map((course) => (
          <section key={course.id} className="rounded-2xl bg-white p-6 ring-1 ring-slate-200">
            <div className="flex items-center justify-between"><div><h3 className="text-xl font-semibold">{course.title}</h3><p className="text-sm text-slate-600">{course.description}</p></div><span className="rounded-full bg-slate-100 px-3 py-1 text-xs">{course.level}</span></div>
            <div className="mt-4 space-y-3">
              {course.modules.map((m) => (
                <div key={m.id}>
                  <div className="font-medium">{m.order}. {m.title}</div>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    {m.lessons.map((l) => (
                      <Link key={l.id} href={`/app/lessons/${l.id}`} className="rounded-xl border px-4 py-3 no-underline hover:bg-slate-50">
                        <div className="font-medium text-slate-900">{l.order}. {l.title}</div>
                        <div className="text-xs text-slate-500">{completed.has(l.id) ? "Пройден" : "Не пройден"} · {l.estimatedMinutes} мин</div>
                      </Link>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>
        ))}
        {courses.length === 0 && <div className="rounded-xl bg-white p-6 ring-1 ring-slate-200 text-slate-600">Пока нет опубликованных курсов. Добавьте их в админке.</div>}
      </div>
    </main>
  );
}
