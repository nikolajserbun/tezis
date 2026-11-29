import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser, requireAdminRole } from "@/lib/auth";
import { prisma } from "@/lib/db";

export default async function AdminBillingPage() {
  const user = await getCurrentUser();
  if (!user || !requireAdminRole(user.role)) redirect("/login");

  const [payments, subscriptions, events, entitlements] = await Promise.all([
    prisma.payment.findMany({ include: { user: { select: { email: true } }, subscription: { select: { status: true, planId: true } } }, orderBy: { createdAt: "desc" }, take: 30 }),
    prisma.subscription.findMany({ include: { user: { select: { email: true } }, plan: { select: { code: true, name: true } } }, orderBy: { createdAt: "desc" }, take: 30 }),
    prisma.webhookEvent.findMany({ orderBy: { createdAt: "desc" }, take: 30 }),
    prisma.entitlement.findMany({ include: { user: { select: { email: true } } }, orderBy: { createdAt: "desc" }, take: 30 }),
  ]);

  return (
    <main className="mx-auto max-w-7xl px-6 py-10">
      <div className="flex items-center justify-between"><h1 className="text-3xl font-bold">Биллинг</h1><Link href="/admin" className="text-sm text-brand-700">← Админка</Link></div>

      <section className="mt-8">
        <h2 className="text-xl font-semibold">Платежи</h2>
        <div className="mt-3 overflow-x-auto rounded-2xl bg-white ring-1 ring-slate-200">
          <table className="min-w-full text-sm"><thead className="bg-slate-50 text-left"><tr><th className="p-3">Дата</th><th className="p-3">User</th><th className="p-3">Provider</th><th className="p-3">Status</th><th className="p-3">Amount</th><th className="p-3">External</th></tr></thead>
            <tbody>{payments.map((p) => <tr key={p.id} className="border-t"><td className="p-3">{p.createdAt.toLocaleString("ru-RU")}</td><td className="p-3">{p.user.email}</td><td className="p-3">{p.provider}</td><td className="p-3">{p.status}</td><td className="p-3">{Math.round(p.amountMinor/100)} ₽</td><td className="p-3 font-mono text-xs">{p.externalId ?? "-"}</td></tr>)}</tbody>
          </table>
        </div>
      </section>

      <section className="mt-8">
        <h2 className="text-xl font-semibold">Подписки</h2>
        <div className="mt-3 overflow-x-auto rounded-2xl bg-white ring-1 ring-slate-200">
          <table className="min-w-full text-sm"><thead className="bg-slate-50 text-left"><tr><th className="p-3">User</th><th className="p-3">Plan</th><th className="p-3">Status</th><th className="p-3">Period</th><th className="p-3">Provider</th></tr></thead>
            <tbody>{subscriptions.map((s) => <tr key={s.id} className="border-t"><td className="p-3">{s.user.email}</td><td className="p-3">{s.plan.code}</td><td className="p-3">{s.status}</td><td className="p-3">{s.currentPeriodEnd?.toLocaleDateString("ru-RU") ?? "-"}</td><td className="p-3">{s.provider}</td></tr>)}</tbody>
          </table>
        </div>
      </section>

      <section className="mt-8">
        <h2 className="text-xl font-semibold">Webhook events</h2>
        <div className="mt-3 overflow-x-auto rounded-2xl bg-white ring-1 ring-slate-200">
          <table className="min-w-full text-sm"><thead className="bg-slate-50 text-left"><tr><th className="p-3">Дата</th><th className="p-3">Provider</th><th className="p-3">Type</th><th className="p-3">Status</th><th className="p-3">External</th><th className="p-3">Error</th></tr></thead>
            <tbody>{events.map((e) => <tr key={e.id} className="border-t"><td className="p-3">{e.createdAt.toLocaleString("ru-RU")}</td><td className="p-3">{e.provider}</td><td className="p-3">{e.type}</td><td className="p-3">{e.status}</td><td className="p-3 font-mono text-xs">{e.externalEventId}</td><td className="p-3 text-red-600">{e.error ?? "-"}</td></tr>)}</tbody>
          </table>
        </div>
      </section>

      <section className="mt-8">
        <h2 className="text-xl font-semibold">Entitlements</h2>
        <div className="mt-3 overflow-x-auto rounded-2xl bg-white ring-1 ring-slate-200">
          <table className="min-w-full text-sm"><thead className="bg-slate-50 text-left"><tr><th className="p-3">User</th><th className="p-3">Code</th><th className="p-3">Status</th><th className="p-3">Source</th><th className="p-3">Ends</th></tr></thead>
            <tbody>{entitlements.map((e) => <tr key={e.id} className="border-t"><td className="p-3">{e.user.email}</td><td className="p-3">{e.code}</td><td className="p-3">{e.status}</td><td className="p-3">{e.source}</td><td className="p-3">{e.endsAt?.toLocaleDateString("ru-RU") ?? "-"}</td></tr>)}</tbody>
          </table>
        </div>
      </section>
    </main>
  );
}