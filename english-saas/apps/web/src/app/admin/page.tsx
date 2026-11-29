import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser, requireAdminRole } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { logoutAction } from "@/lib/actions";

export default async function AdminPage() {
  const user = await getCurrentUser();
  if (!user || !requireAdminRole(user.role)) redirect("/login");

  const [users, courses, lessons, payments] = await Promise.all([
    prisma.user.count(),
    prisma.course.count(),
    prisma.lesson.count(),
    prisma.payment.count(),
  ]);

  const cards = [
    { label: "Пользователи", value: users, href: "/admin" },
    { label: "Курсы", value: courses, href: "/admin/courses" },
    { label: "Уроки", value: lessons, href: "/admin/courses" },
    { label: "Платежи", value: payments, href: "/admin/billing" },
  ];

  return (
    <main className="mx-auto max-w-6xl px-6 py-12">
      <div className="flex items-center justify-between">
        <div><h1 className="text-3xl font-bold">Админ-панель</h1><p className="mt-2 text-slate-600">Вы вошли как {user.email} ({user.role})</p></div>
        <form action={logoutAction}><button className="rounded-lg border px-3 py-2 text-sm">Выйти</button></form>
      </div>
      <div className="mt-8 grid gap-4 sm:grid-cols-4">
        {cards.map((card) => (
          <Link key={card.label} href={card.href as any} className="rounded-2xl bg-white p-5 ring-1 ring-slate-200 no-underline">
            <div className="text-sm text-slate-500">{card.label}</div><div className="mt-2 text-3xl font-bold text-slate-900">{card.value}</div>
          </Link>
        ))}
      </div>
      <div className="mt-8 grid gap-3 sm:grid-cols-3">
        <Link href="/admin/courses" className="rounded-xl bg-white p-4 ring-1 ring-slate-200 no-underline">Управление курсами и уроками</Link>
        <Link href="/admin/billing" className="rounded-xl bg-white p-4 ring-1 ring-slate-200 no-underline">Биллинг / платежи / webhooks</Link>
        <Link href="/app" className="rounded-xl bg-white p-4 ring-1 ring-slate-200 no-underline">Открыть кабинет ученика</Link>
      </div>
    </main>
  );
}
