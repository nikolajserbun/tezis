import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getUserPlanCode } from "@/lib/billing";
import { starsForRubles } from "@english-saas/shared";
import { Mascot } from "@/components/Mascot";
import { PlayHeader } from "@/components/PlayHeader";
import { PlayFooter } from "@/components/PlayFooter";

export default async function BillingPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const [plans, planCode, payments] = await Promise.all([
    prisma.plan.findMany({ where: { isActive: true }, orderBy: { priceMinor: "asc" } }),
    getUserPlanCode(user.id),
    prisma.payment.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 10 }),
  ]);

  return (
    <main className="play" id="top">
      <PlayHeader
        links={[{ href: "/app", label: "Путь" }, { href: "/app/profile", label: "Профиль" }]}
        actions={<a href="/app" className="play-nav-cta">К кабинету</a>}
      />

      <section className="play-section wrap">
        <div className="app-play-hello">
          <div><span>Подписка</span><h1>Выберите темп</h1></div>
          <Mascot mood="cheer" className="app-play-hello-mascot" />
        </div>
        <p>Текущий план: <b>{planCode}</b>. Оплата проходит внутри Telegram через Stars.</p>
      </section>

      <section className="play-section wrap">
        <div className="play-plans">
          {plans.map((plan) => {
            const limits = plan.limits as { lessonsPerDay?: number | null; neuronsPerDay?: number };
            const stars = plan.priceMinor > 0 ? starsForRubles(plan.priceMinor / 100) : 0;
            return (
              <article key={plan.id} className={`play-plan ${plan.code === "PRO" ? "play-plan--featured" : ""}`}>
                {plan.code === "PRO" && <span className="play-plan-badge">Лучший выбор</span>}
                <h3>{plan.name}</h3>
                <p className="play-plan-price">{plan.priceMinor === 0 ? "0 ₽" : `${Math.round(plan.priceMinor / 100)} ₽`}<small>/мес</small></p>
                {stars > 0 && <p className="play-art-label">{stars} ⭐/мес · курс 1 ⭐ = 1,3 ₽</p>}
                <p className="play-art-label">{plan.description}</p>
                <p className="play-art-label">
                  Уроков: <b>{limits.lessonsPerDay === null ? "безлимит" : limits.lessonsPerDay ?? "—"} в день</b>
                  {' · '}Нейронов: <b>{limits.neuronsPerDay ?? "—"} в день</b>
                </p>
                {plan.priceMinor > 0 ? (
                  <a
                    href={`https://t.me/${process.env.TELEGRAM_BOT_USERNAME ?? "your_bot"}?start=subscribe_${plan.code}`}
                    className="play-plan-btn play-plan-btn--bright"
                  >
                    Оплатить Stars
                  </a>
                ) : (
                  <div className="play-form-note">Активен по умолчанию</div>
                )}
                {plan.priceMinor > 0 && <div className="play-art-label">Откройте бота и используйте /subscribe. Без YooKassa.</div>}
              </article>
            );
          })}
        </div>
      </section>

      <section className="play-section wrap">
        <div className="play-section-head"><h2>История платежей</h2></div>
        <div className="play-list">
          {payments.map((p) => (
            <div key={p.id} className="play-list-item">
              <span>{p.description ?? p.provider}<small>{p.createdAt.toLocaleString("ru-RU")} · {p.status}</small></span>
              <span>{p.currency === "XTR" ? `${p.amountMinor} ⭐` : `${Math.round(p.amountMinor / 100)} ₽`}</span>
            </div>
          ))}
          {payments.length === 0 && <div className="play-form-note">Платежей пока нет.</div>}
        </div>
      </section>

      <PlayFooter />
    </main>
  );
}
