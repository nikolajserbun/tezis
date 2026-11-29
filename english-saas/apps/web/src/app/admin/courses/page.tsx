import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser, requireAdminRole } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { createCourseAction } from "@/lib/actions";

export default async function AdminCoursesPage() {
  const user = await getCurrentUser();
  if (!user || !requireAdminRole(user.role)) redirect("/login");
  const courses = await prisma.course.findMany({ include: { _count: { select: { modules: true } } }, orderBy: { createdAt: "desc" } });

  return (
    <main className="mx-auto max-w-6xl px-6 py-10">
      <div className="flex items-center justify-between"><h1 className="text-3xl font-bold">Курсы</h1><Link href="/admin" className="text-sm text-brand-700">← Админка</Link></div>
      <div className="mt-8 grid gap-6 lg:grid-cols-[360px_1fr]">
        <form action={createCourseAction} className="space-y-3 rounded-2xl bg-white p-5 ring-1 ring-slate-200">
          <h2 className="font-semibold">Создать курс</h2>
          <input name="slug" placeholder="slug (a1-basics)" required className="w-full rounded-lg border px-3 py-2" />
          <input name="title" placeholder="Название" required className="w-full rounded-lg border px-3 py-2" />
          <textarea name="description" placeholder="Описание" className="w-full rounded-lg border px-3 py-2" />
          <select name="level" className="w-full rounded-lg border px-3 py-2" defaultValue="A1">{["A1","A2","B1","B2","C1","C2"].map(l=><option key={l} value={l}>{l}</option>)}</select>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="published" /> Опубликован</label>
          <button className="rounded-lg bg-brand-700 px-4 py-2 text-sm font-semibold text-white">Создать</button>
        </form>
        <div className="space-y-3">
          {courses.map((c) => (
            <Link key={c.id} href={`/admin/courses/${c.id}`} className="block rounded-2xl bg-white p-5 ring-1 ring-slate-200 no-underline hover:bg-slate-50">
              <div className="flex items-center justify-between"><div className="font-semibold text-slate-900">{c.title}</div><span className="text-xs text-slate-500">{c.published ? "published" : "draft"}</span></div>
              <div className="mt-1 text-sm text-slate-600">/{c.slug} · {c.level} · модулей: {c._count.modules}</div>
            </Link>
          ))}
          {courses.length === 0 && <div className="rounded-xl bg-white p-6 ring-1 ring-slate-200 text-slate-600">Курсов пока нет.</div>}
        </div>
      </div>
    </main>
  );
}
