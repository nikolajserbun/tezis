import { Mascot } from "@/components/Mascot";
import { PlayHeader } from "@/components/PlayHeader";
import { PlayFooter } from "@/components/PlayFooter";
import { prisma } from "@/lib/db";
import { planFeatures, planStars } from "@/lib/plan-view";

/** Plan cards must always reflect what the owner edits in the admin panel. */
export const dynamic = "force-dynamic";

const lessons = [
  {
    letter: "A",
    title: "A. Алфавит",
    summary: "Все 26 букв: заглавные, строчные и слова на каждую букву. Без аудио и произношения.",
  },
  {
    letter: "B",
    title: "B. Первые слова",
    summary: "Простые слова на уже выученные буквы: pen, cat, dog, sun, book и другие.",
  },
  {
    letter: "C",
    title: "C. Present Simple",
    summary: "Полное объяснение Present Simple и примеры на словах из урока B.",
  },
];

export default async function HomePage() {
  const [planRows, bot] = await Promise.all([
    prisma.plan.findMany({ where: { isActive: true }, orderBy: { priceMinor: "asc" } }),
    Promise.resolve(process.env.TELEGRAM_BOT_USERNAME?.replace(/^@/, "") ?? ""),
  ]);
  const plans = planRows.map((plan) => {
    const stars = planStars(plan.priceMinor);
    return {
      code: plan.code,
      name: plan.name || plan.code,
      price: plan.priceMinor === 0 ? "0 ₽" : `${Math.round(plan.priceMinor / 100)} ₽`,
      detail: stars > 0 ? `= ${stars} Stars / мес` : "/ мес",
      features: planFeatures(plan.features, plan),
      cta: plan.code === "FREE" ? "Начать бесплатно" : `Выбрать ${plan.code}`,
      featured: plan.code === "PRO",
    };
  });
  const entryUrl = bot ? `https://t.me/${bot}?start=menu` : "/miniapp";
  const entryTarget = bot ? ("_blank" as const) : undefined;
  const entryRel = bot ? ("noreferrer" as const) : undefined;
  const entryLabel = bot ? "Открыть в Telegram" : "Открыть Mini App";

  return (
    <main className="play" id="top">
      <PlayHeader
        links={[
          { href: "#lessons", label: "Уроки" },
          { href: "#plans", label: "Тарифы" },
        ]}
        actions={
          <a href={entryUrl} target={entryTarget} rel={entryRel} className="play-nav-cta">{entryLabel}</a>
        }
      />

      <section className="play-hero wrap">
        <div className="play-hero-copy">
          <span className="play-hero-badge">Английский с нуля · уроки A → B → C</span>
          <h1>С алфавита —<br />до первых фраз.</h1>
          <p>
            Реплика ведёт от букв к первым словам и простой грамматике. Короткие
            задания, понятные подсказки и прогресс, который видно сразу.
          </p>
          <div className="play-hero-actions">
            <a href={entryUrl} target={entryTarget} rel={entryRel} className="play-btn play-btn--primary">
              {bot ? "Начать в Telegram" : "Открыть Mini App"}
            </a>
            <a href="#lessons" className="play-btn play-btn--light">Посмотреть уроки</a>
          </div>
          <div className="play-stats">
            <span>⚡ <b>Прогресс по урокам</b></span>
            <span>★ <b>Оплата Stars</b></span>
            <span>🤖 <b>Нейроны для AI-чата</b></span>
          </div>
        </div>
        <div className="play-hero-art">
          <div className="play-art-cloud" aria-hidden="true" />
          <div className="play-art-card">
            <span className="play-art-label">Урок A · Алфавит</span>
            <div className="play-art-progress"><i /></div>
            <div className="play-art-options">
              <span className="is-pick">A a — apple</span>
              <span>B b — book</span>
              <span>C c — cat</span>
            </div>
          </div>
          <Mascot mood="cheer" className="play-hero-mascot" />
          <span className="play-art-bubble">Буква за буквой</span>
        </div>
      </section>

      <section className="play-section wrap" id="lessons">
        <div className="play-section-head">
          <h2>Три урока, с которых всё начинается</h2>
          <p>Ветка A → B → C: от алфавита к первым словам и Present Simple.</p>
        </div>
        <div className="play-benefits">
          {lessons.map((lesson) => (
            <article className="play-benefit" key={lesson.letter}>
              <span className="play-benefit-icon">{lesson.letter}</span>
              <h3>{lesson.title}</h3>
              <p>{lesson.summary}</p>
              <p>
                <a href={entryUrl} target={entryTarget} rel={entryRel} className="play-link">
                  Начать урок {lesson.letter} →
                </a>
              </p>
            </article>
          ))}
        </div>
      </section>

      <section className="play-section wrap" id="plans">
        <div className="play-section-head">
          <h2>Выберите темп</h2>
          <p>Актуальные цены, лимиты и возможности тарифов — прямо из настроек проекта.</p>
        </div>
        <div className="play-benefits">
          {plans.map((plan) => (
            <article
              className={`play-plan ${plan.featured ? "play-plan--featured" : ""}`}
              key={plan.code}
            >
              {plan.featured && <span className="play-plan-badge">Лучший выбор</span>}
              <h3>{plan.name}</h3>
              <p className="play-plan-price">{plan.price} <small>{plan.detail}</small></p>
              <ul>
                {plan.features.map((feature) => <li key={feature}>{feature}</li>)}
              </ul>
              <a
                href={entryUrl}
                target={entryTarget}
                rel={entryRel}
                className={`play-plan-btn ${plan.featured ? "play-plan-btn--bright" : ""}`}
              >
                {plan.cta}
              </a>
            </article>
          ))}
        </div>
        <p className="play-art-label">
          Промокод можно активировать в <a href="/app/billing" className="play-link">кабинете на странице подписки</a> или в боте командой /promo.
        </p>
      </section>

      <section className="play-section wrap play-mini">
        <div className="play-mini-copy">
          <span className="play-hero-badge">Всё в одном месте</span>
          <h2>Урок, прогресс и тариф — прямо в Telegram</h2>
          <p>
            Откройте бота и продолжайте с того места, где остановились. Без бота
            доступен Mini App: тот же путь A → B → C в браузере.
          </p>
          <a href={entryUrl} target={entryTarget} rel={entryRel} className="play-btn play-btn--primary">
            {entryLabel}
          </a>
        </div>
        <div className="play-mini-visual">
          <div className="play-mini-card">
            <span>Первый путь</span>
            <strong>A → B → C</strong>
            <i><em /></i>
          </div>
          <Mascot mood="happy" className="play-mini-mascot" />
        </div>
      </section>

      <PlayFooter />
    </main>
  );
}
