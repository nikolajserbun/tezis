import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser, requireAdminRole } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { createExerciseAction, updateExerciseAction, deleteExerciseAction } from "@/lib/actions";
import { exerciseTemplates } from "@/lib/exercise";

export default async function AdminLessonPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ type?: string }> }) {
  const user = await getCurrentUser();
  if (!user || !requireAdminRole(user.role)) redirect("/login");
  const { id } = await params;
  const sp = await searchParams;
  const lesson = await prisma.lesson.findUnique({
    where: { id },
    include: { module: { include: { course: true } }, exercises: { orderBy: { order: "asc" } } },
  });
  if (!lesson) notFound();
  // Templates stay in the codebase, but audio and speaking exercises are not
  // offered in the admin UI while the from-zero course is in use.
  const availableTypes = Object.keys(exerciseTemplates).filter(
    (item) => item !== "LISTENING" && item !== "SPEAKING_PROMPT",
  );
  const type = sp.type && availableTypes.includes(sp.type) ? sp.type : "SINGLE_CHOICE";
  const template = exerciseTemplates[type];

  return (
    <main className="mx-auto max-w-7xl px-6 py-10">
      <Link href={`/admin/courses/${lesson.module.courseId}`} className="text-sm text-brand-700">← Курс</Link>
      <h1 className="mt-2 text-3xl font-bold">Урок: {lesson.title}</h1>
      <p className="text-slate-600">{lesson.module.course.title} / {lesson.module.title}</p>

      <div className="mt-8 grid gap-6 xl:grid-cols-[420px_1fr]">
        <section className="rounded-2xl bg-white p-5 ring-1 ring-slate-200">
          <h2 className="font-semibold">Добавить упражнение</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {availableTypes.map((t) => (
              <Link key={t} href={`/admin/lessons/${lesson.id}?type=${t}`} className={`rounded-full border px-3 py-1 text-xs no-underline ${t===type?"bg-brand-700 text-white border-brand-700":"text-slate-700"}`}>{t}</Link>
            ))}
          </div>
          <form action={createExerciseAction} className="mt-4 space-y-3">
            <input type="hidden" name="lessonId" value={lesson.id} />
            <label className="block text-sm">Порядок<input name="order" type="number" min={1} defaultValue={lesson.exercises.length + 1} className="mt-1 w-full rounded-lg border px-3 py-2" /></label>
            <label className="block text-sm">Prompt<input name="prompt" defaultValue={String((template as any).prompt ?? "")} className="mt-1 w-full rounded-lg border px-3 py-2" /></label>
            <label className="block text-sm">Баллы<input name="points" type="number" min={1} defaultValue={Number((template as any).points ?? 1)} className="mt-1 w-full rounded-lg border px-3 py-2" /></label>
            <label className="block text-sm">Payload (JSON, валидируется Zod)
              <textarea name="payload" defaultValue={JSON.stringify(template, null, 2)} className="mt-1 h-80 w-full rounded-lg border px-3 py-2 font-mono text-xs" />
            </label>
            <button className="rounded-lg bg-brand-700 px-4 py-2 text-sm font-semibold text-white">Создать упражнение</button>
          </form>
        </section>

        <section className="space-y-4">
          {lesson.exercises.map((ex) => (
            <details key={ex.id} className="rounded-2xl bg-white p-5 ring-1 ring-slate-200">
              <summary className="cursor-pointer font-medium">{ex.order}. [{ex.type}] {ex.prompt} <span className="text-slate-400">({ex.points} балл.)</span></summary>
              <form action={updateExerciseAction} className="mt-4 space-y-3">
                <input type="hidden" name="id" value={ex.id} />
                <input type="hidden" name="lessonId" value={lesson.id} />
                <div className="grid gap-3 sm:grid-cols-3">
                  <label className="text-sm">Порядок<input name="order" type="number" min={1} defaultValue={ex.order} className="mt-1 w-full rounded-lg border px-3 py-2" /></label>
                  <label className="text-sm sm:col-span-2">Prompt<input name="prompt" defaultValue={ex.prompt} className="mt-1 w-full rounded-lg border px-3 py-2" /></label>
                </div>
                <label className="block text-sm">Баллы<input name="points" type="number" min={1} defaultValue={ex.points} className="mt-1 w-full rounded-lg border px-3 py-2" /></label>
                <label className="block text-sm">Payload (JSON)
                  <textarea name="payload" defaultValue={JSON.stringify(ex.payload, null, 2)} className="mt-1 h-72 w-full rounded-lg border px-3 py-2 font-mono text-xs" />
                </label>
                <div className="flex gap-2">
                  <button className="rounded-lg bg-brand-700 px-4 py-2 text-sm font-semibold text-white">Сохранить</button>
                </div>
              </form>
              <form action={deleteExerciseAction} className="mt-2">
                <input type="hidden" name="id" value={ex.id} />
                <input type="hidden" name="lessonId" value={lesson.id} />
                <button className="rounded-lg border border-red-300 px-4 py-2 text-sm text-red-700">Удалить</button>
              </form>
            </details>
          ))}
          {lesson.exercises.length === 0 && <div className="rounded-xl bg-white p-6 ring-1 ring-slate-200 text-slate-600">Упражнений пока нет.</div>}
        </section>
      </div>
    </main>
  );
}
