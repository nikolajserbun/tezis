import { Mascot } from "@/components/Mascot";
import { PlayHeader } from "@/components/PlayHeader";
import { PlayFooter } from "@/components/PlayFooter";

const path = [
  { title: "Приветствие", state: "done" },
  { title: "Кто это?", state: "done" },
  { title: "Знакомство", state: "active" },
  { title: "Работа", state: "next" },
  { title: "Кафе", state: "next" },
];

export default function HomePage() {
  const bot = process.env.TELEGRAM_BOT_USERNAME?.replace(/^@/, "") ?? "";
  const botUrl = bot ? `https://t.me/${bot}?start=menu` : "/miniapp";

  return (
    <main className="play" id="top">
      <PlayHeader
        links={[
          { href: "#path", label: "Путь" },
          { href: "#lesson", label: "Урок" },
          { href: "#plans", label: "Тарифы" },
        ]}
        actions={
          <a href={botUrl} className="play-nav-cta" target="_blank" rel="noreferrer">Открыть в Telegram</a>
        }
      />

      <section className="play-hero wrap">
        <div className="play-hero-copy">
          <span className="play-hero-badge">Пять минут в день · без скучных таблиц</span>
          <h1>Учите язык.<br />Копите серию.</h1>
          <p>Короткие уроки, понятные вопросы и маленькая победа после каждого ответа. Начните с простой фразы — и говорите свободнее каждый день.</p>
          <div className="play-hero-actions">
            <a href={botUrl} className="play-btn play-btn--primary">Начать бесплатно</a>
            <a href="#path" className="play-btn play-btn--light">Посмотреть путь</a>
          </div>
          <div className="play-stats">
            <span>⚡ <b>XP и серия</b></span>
            <span>★ <b>Оплата Stars</b></span>
            <span>🤖 <b>AI-репетитор</b></span>
          </div>
        </div>
        <div className="play-hero-art">
          <div className="play-art-cloud" aria-hidden="true" />
          <div className="play-art-card">
            <span className="play-art-label">Урок 3 · Знакомство</span>
            <div className="play-art-progress"><i /></div>
            <div className="play-art-options">
              <span className="is-pick">I work in Moscow</span>
              <span>I am work in Moscow</span>
              <span>I working in Moscow</span>
            </div>
          </div>
          <Mascot mood="cheer" className="play-hero-mascot" />
          <span className="play-art-bubble">Отлично! +10 XP</span>
        </div>
      </section>

      <section className="play-section wrap" id="path">
        <div className="play-section-head">
          <h2>Ваш путь</h2>
          <p>Пять коротких уроков в неделю. Каждый следующий открывается после предыдущего.</p>
        </div>
        <div className="play-path">
          <div className="play-path-line" aria-hidden="true" />
          {path.map((item, index) => (
            <a
              key={item.title}
              href={botUrl}
              className={`play-node play-node--${item.state}`}
              aria-label={`Урок ${index + 1}: ${item.title}`}
            >
              <span className="play-node-icon">{item.state === "done" ? "✓" : index + 1}</span>
              <span className="play-node-title">{item.title}</span>
            </a>
          ))}
        </div>
        <div className="play-node-detail">
          <span>Урок 3 · Знакомство</span>
          <a href={botUrl}>Начать обучение →</a>
        </div>
      </section>

      <section className="play-section wrap" id="lesson">
        <div className="play-lesson">
          <div className="play-lesson-card">
            <div className="play-lesson-top">
              <span className="play-lesson-count">Вопрос 1 из 3</span>
              <span className="play-lesson-hearts">♥ 5</span>
            </div>
            <div className="play-lesson-progress"><i style={{ width: "33%" }} /></div>
            <h3>Переведите фразу</h3>
            <p className="play-lesson-prompt">Я работаю в Москве</p>
            <div className="play-lesson-options">
              <a href={botUrl} className="is-pick">I work in Moscow</a>
              <a href={botUrl}>I am work in Moscow</a>
              <a href={botUrl}>I working in Moscow</a>
            </div>
            <div className="play-lesson-feedback"><span>Выберите вариант — мы сразу покажем, верно ли это.</span></div>
            <a href={botUrl} className="play-btn play-btn--primary play-lesson-next">Попробовать в кабинете</a>
          </div>
          <div className="play-lesson-side">
            <Mascot mood="happy" className="play-lesson-mascot" />
            <h3>Давайте разберёмся</h3>
            <p>Выберите вариант — мы сразу покажем, верно ли это. Ошибки — часть тренировки.</p>
            <div className="play-side-xp">⚡ XP за каждый ответ</div>
          </div>
        </div>
      </section>

      <section className="play-section wrap play-benefits">
        <div className="play-benefit">
          <span className="play-benefit-icon">⏱</span>
          <h3>Пять минут</h3>
          <p>Урок укладывается в короткий перерыв и не утомляет.</p>
        </div>
        <div className="play-benefit">
          <span className="play-benefit-icon">🎯</span>
          <h3>Одна цель</h3>
          <p>На экране только одно задание и понятный следующий шаг.</p>
        </div>
        <div className="play-benefit">
          <span className="play-benefit-icon">💬</span>
          <h3>Живые фразы</h3>
          <p>Сразу в Telegram, чтобы повторить между делами.</p>
        </div>
      </section>

      <section className="play-section wrap" id="plans">
        <div className="play-section-head">
          <h2>Выберите темп</h2>
          <p>Начните бесплатно. Плюс открывает AI-репетитора и все темы.</p>
        </div>
        <div className="play-plans">
          <article className="play-plan">
            <h3>Бесплатно</h3>
            <p className="play-plan-price">0 ₽</p>
            <ul><li>Базовые уроки</li><li>Серия и XP</li><li>10 AI-сообщений в день</li></ul>
            <a href={botUrl} className="play-plan-btn">Начать</a>
          </article>
          <article className="play-plan play-plan--featured">
            <span className="play-plan-badge">Лучший выбор</span>
            <h3>Плюс</h3>
            <p className="play-plan-price">299 ₽ <small>/ мес</small></p>
            <ul><li>Все темы и курсы</li><li>AI-репетитор без лимита</li><li>Проверка речи</li><li>Оплата Stars</li></ul>
            <a href="/app/billing" className="play-plan-btn play-plan-btn--bright">Узнать больше</a>
          </article>
        </div>
      </section>

      <PlayFooter />
    </main>
  );
}
