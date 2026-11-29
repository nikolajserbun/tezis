import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getUserPlanCode } from "@/lib/billing";

export default async function BillingPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const [plans, planCode, payments] = await Promise.all([
    prisma.plan.findMany({ where: { isActive: true }, orderBy: { priceMinor: "asc" } }),
    getUserPlanCode(user.id),
    prisma.payment.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 10 }),
  ]);

  return (
    <main className="mx-auto max-w-5xl px-6 py-12">
      <h1 className="text-3xl font-bold">Подписка</h1>
      <p className="mt-2 text-slate-600">Текущий план: <b>{planCode}</b></p>

      <div className="mt-8 grid gap-4 md:grid-cols-3">
        {plans.map((plan) => (
          <div key={plan.id} className="rounded-2xl bg-white p-6 ring-1 ring-slate-200">
            <div className="text-sm text-slate-500">{plan.code}</div>
            <div className="mt-1 text-xl font-semibold">{plan.name}</div>
            <div className="mt-2 text-3xl font-bold">{plan.priceMinor === 0 ? "0 ₽" : `${Math.round(plan.priceMinor / 100)} ₽`}<span className="text-sm font-normal text-slate-500">/мес</span></div>
            <p className="mt-2 text-sm text-slate-600">{plan.description}</p>
            {plan.priceMinor > 0 ? (
              <div className="mt-4 space-y-2">
                <a href={`https://t.me/${process.env.TELEGRAM_BOT_USERNAME ?? "your_bot"}?start=subscribe_${plan.code}`} className="inline-block rounded-lg bg-brand-700 px-4 py-2 text-sm font-semibold text-white no-underline">Оплатить Telegram Stars</a>
                <div className="text-xs text-slate-500">Откройте бота и используйте /subscribe. Оплата проходит внутри Telegram, без YooKassa.</div>
              </div>
            ) : (
              <div className="mt-4 text-sm text-slate-500">Активен по умолчанию</div>
            )}
          </div>
        ))}
      </div>

      <h2 className="mt-10 text-xl font-semibold">История платежей</h2>
      <div className="mt-4 space-y-2">
        {payments.map((p) => (
          <div key={p.id} className="rounded-xl bg-white p-4 ring-1 ring-slate-200 text-sm flex justify-between gap-4">
            <div><div className="font-medium">{p.description ?? p.provider}</div><div className="text-slate-500">{p.createdAt.toLocaleString("ru-RU")}</div></div>
            <div className="text-right"><div>{p.currency === "XTR" ? `${p.amountMinor} ⭐` : `${Math.round(p.amountMinor / 100)} ₽`}</div><div className="text-slate-500">{p.status}</div></div>
          </div>
        ))}
        {payments.length === 0 && <div className="rounded-xl bg-white p-4 ring-1 ring-slate-200 text-sm text-slate-500">Платежей пока нет.</div>}
      </div>
    </main>
  );
}
