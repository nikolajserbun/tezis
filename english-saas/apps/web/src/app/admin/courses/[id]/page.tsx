import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser, requireAdminRole } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { createLessonAction, createModuleAction } from "@/lib/actions";

export default async function AdminCourseDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user || !requireAdminRole(user.role)) redirect("/login");
  const { id } = await params;
  const course = await prisma.course.findUnique({ where: { id }, include: { modules: { orderBy: { order: "asc" }, include: { lessons: { orderBy: { order: "asc" } } } } } });
  if (!course) notFound();

  return (
    <main className="mx-auto max-w-6xl px-6 py-10">
      <Link href="/admin/courses" className="text-sm text-brand-700">← Курсы</Link>
      <h1 className="mt-2 text-3xl font-bold">{course.title}</h1>
      <p className="text-slate-600">/{course.slug} · {course.level} · {course.published ? "published" : "draft"}</p>

      <div className="mt-8 grid gap-6 lg:grid-cols-[360px_1fr]">
        <div className="space-y-6">
          <form action={createModuleAction} className="space-y-3 rounded-2xl bg-white p-5 ring-1 ring-slate-200">
            <h2 className="font-semibold">Добавить модуль</h2>
            <input type="hidden" name="courseId" value={course.id} />
            <input name="order" type="number" min={1} defaultValue={course.modules.length + 1} className="w-full rounded-lg border px-3 py-2" />
            <input name="title" placeholder="Название модуля" required className="w-full rounded-lg border px-3 py-2" />
            <textarea name="description" placeholder="Описание" className="w-full rounded-lg border px-3 py-2" />
            <button className="rounded-lg bg-brand-700 px-4 py-2 text-sm font-semibold text-white">Добавить модуль</button>
          </form>

          <form action={createLessonAction} className="space-y-3 rounded-2xl bg-white p-5 ring-1 ring-slate-200">
            <h2 className="font-semibold">Добавить урок</h2>
            <select name="moduleId" className="w-full rounded-lg border px-3 py-2" required>
              <option value="">Выберите модуль</option>
              {course.modules.map((m) => <option key={m.id} value={m.id}>{m.order}. {m.title}</option>)}
            </select>
            <input name="order" type="number" min={1} defaultValue={1} className="w-full rounded-lg border px-3 py-2" />
            <input name="title" placeholder="Название урока" required className="w-full rounded-lg border px-3 py-2" />
            <textarea name="summary" placeholder="Краткое описание" className="w-full rounded-lg border px-3 py-2" />
            <input name="estimatedMinutes" type="number" min={1} defaultValue={10} className="w-full rounded-lg border px-3 py-2" />
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="published" /> Опубликован</label>
            <button className="rounded-lg bg-brand-700 px-4 py-2 text-sm font-semibold text-white">Добавить урок</button>
          </form>
        </div>

        <div className="space-y-4">
          {course.modules.map((m) => (
            <section key={m.id} className="rounded-2xl bg-white p-5 ring-1 ring-slate-200">
              <h2 className="font-semibold">{m.order}. {m.title}</h2>
              <div className="mt-3 space-y-2">
                {m.lessons.map((l) => (
                  <div key={l.id} className="rounded-lg border px-3 py-2 text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <div className="font-medium">{l.order}. {l.title} <span className="text-slate-400">({l.published ? "published" : "draft"})</span></div>
                      <Link href={`/admin/lessons/${l.id}`} className="text-brand-700 no-underline">Упражнения →</Link>
                    </div>
                    <div className="text-slate-500">{l.summary}</div>
                  </div>
                ))}
                {m.lessons.length === 0 && <div className="text-sm text-slate-500">Уроков пока нет.</div>}
              </div>
            </section>
          ))}
          {course.modules.length === 0 && <div className="rounded-xl bg-white p-6 ring-1 ring-slate-200 text-slate-600">Добавьте первый модуль.</div>}
        </div>
      </div>
    </main>
  );
}
