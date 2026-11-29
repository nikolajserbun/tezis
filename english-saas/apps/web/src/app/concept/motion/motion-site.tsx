"use client";

import { useEffect, useState } from "react";

const phrases = [
  { ru: "Я хочу заказать кофе", en: "I'd like a coffee, please" },
  { ru: "Где ближайшая станция?", en: "Where's the nearest station?" },
  { ru: "Давайте встретимся завтра", en: "Let's meet tomorrow" },
];

const questions = [
  {
    prompt: "Я работаю в Москве",
    options: ["I work in Moscow", "I am work in Moscow", "I working Moscow"],
    answer: 0,
    hint: "Глагол work в настоящем времени: I work.",
  },
  {
    prompt: "Она читает книгу",
    options: ["She read book", "She is reading a book", "She reading book"],
    answer: 1,
    hint: "Действие происходит сейчас: is reading.",
  },
  {
    prompt: "Мы были вчера дома",
    options: ["We are home tomorrow", "We was at home yesterday", "We were at home yesterday"],
    answer: 2,
    hint: "Для yesterday нужен were.",
  },
];

export function MotionSite() {
  const [phrase, setPhrase] = useState(0);
  const [listening, setListening] = useState(false);
  const [question, setQuestion] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => setPhrase((value) => (value + 1) % phrases.length), 3800);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!listening) return;
    const timer = window.setTimeout(() => setListening(false), 1900);
    return () => window.clearTimeout(timer);
  }, [listening]);

  const current = questions[question];
  const isCorrect = selected === current.answer;
  const isWrong = selected !== null && !isCorrect;

  function choose(index: number) {
    setSelected(index);
  }

  function next() {
    setQuestion((value) => (value + 1) % questions.length);
    setSelected(null);
  }

  return (
    <main className="motion">
      <div className="motion-bg" aria-hidden="true">
        <span className="motion-orb motion-orb--one" />
        <span className="motion-orb motion-orb--two" />
        <span className="motion-grid" />
      </div>

      <header className="motion-nav wrap">
        <a href="#top" className="motion-logo">
          <span className="motion-logo-mark" aria-hidden="true">
            <i />
            <i />
          </span>
          Фраза
        </a>
        <nav className="motion-nav-links" aria-label="Разделы">
          <a href="#how">Как это работает</a>
          <a href="#try">Попробовать</a>
          <a href="#plans">Тарифы</a>
        </nav>
        <a href="/concept/motion/miniapp" className="motion-nav-cta">
          Открыть Mini App
        </a>
      </header>

      <section className="motion-hero wrap" id="top">
        <div className="motion-hero-copy">
          <p className="motion-eyebrow">Разговорный английский · каждый день</p>
          <h1 className="motion-title">
            Английский,
            <br />
            который <em>звучит</em>
          </h1>
          <p className="motion-lead">
            Учитесь живым фразам, а не таблицам. Пять минут в день — и вы начинаете говорить свободнее.
          </p>
          <div className="motion-hero-actions">
            <a href="/concept/motion/miniapp" className="motion-btn motion-btn--primary">
              Начать бесплатно
            </a>
            <a href="#try" className="motion-btn motion-btn--ghost">
              Попробовать урок
            </a>
          </div>
          <div className="motion-trust">
            <span>без карты</span>
            <span>5 минут в день</span>
            <span>в Telegram</span>
          </div>
        </div>

        <div className="motion-stage" aria-live="polite">
          <div className="motion-stage-card">
            <div className="motion-stage-top">
              <span>Фраза дня</span>
              <span className="motion-stage-dots">
                {phrases.map((_, index) => (
                  <i key={index} className={index === phrase ? "is-active" : ""} />
                ))}
              </span>
            </div>
            <p className="motion-stage-ru" key={`ru-${phrase}`}>
              {phrases[phrase].ru}
            </p>
            <div className="motion-stage-arrow" aria-hidden="true">
              <span />
              <svg viewBox="0 0 24 24">
                <path d="M5 12h13m-5-5 5 5-5 5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </div>
            <p className="motion-stage-en" key={`en-${phrase}`}>
              {phrases[phrase].en.split(" ").map((word, index) => (
                <span key={`${word}-${index}`} style={{ animationDelay: `${index * 70}ms` }}>
                  {word}
                </span>
              ))}
            </p>
            <button
              type="button"
              className={`motion-listen ${listening ? "is-playing" : ""}`}
              onClick={() => setListening(true)}
            >
              <span className="motion-wave" aria-hidden="true">
                <i />
                <i />
                <i />
                <i />
              </span>
              {listening ? "Слушаем…" : "Прослушать"}
            </button>
          </div>
          <span className="motion-chip motion-chip--one">present perfect</span>
          <span className="motion-chip motion-chip--two">to get used to</span>
          <span className="motion-chip motion-chip--three">RW</span>
        </div>
      </section>

      <section className="motion-section wrap" id="how">
        <div className="motion-section-head">
          <p className="motion-eyebrow">Как это работает</p>
          <h2>От системы — к разговору</h2>
        </div>
        <div className="motion-steps">
          <article className="motion-step">
            <span className="motion-step-num">01</span>
            <div className="motion-step-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24"><path d="M4 6h16M4 12h10M4 18h13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
            </div>
            <h3>Выбираете тему</h3>
            <p>Знакомство, работа, путешествия — только то, что пригодится в разговоре.</p>
          </article>
          <article className="motion-step">
            <span className="motion-step-num">02</span>
            <div className="motion-step-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24"><path d="M12 3v3m0 12v3M3 12h3m12 0h3M5.6 5.6 8 8m8 8 2.4 2.4M18.4 5.6 16 8M8 16l-2.4 2.4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
            </div>
            <h3>Собираете фразу</h3>
            <p>Слова складываются сами — вы запоминаете порядок, а не правила.</p>
          </article>
          <article className="motion-step">
            <span className="motion-step-num">03</span>
            <div className="motion-step-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24"><path d="M4 12a8 8 0 0 1 8-8 8 8 0 0 1 8 8 8 8 0 0 1-8 8 8 8 0 0 1-8-8Zm8-4v5l3 2" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
            </div>
            <h3>Говорите вслух</h3>
            <p>Короткая проверка произношения закрепляет навык сразу после урока.</p>
          </article>
        </div>
      </section>

      <section className="motion-section wrap" id="try">
        <div className="motion-try">
          <div className="motion-try-copy">
            <p className="motion-eyebrow">Живой урок</p>
            <h2>Попробуйте прямо здесь</h2>
            <p className="motion-lead">Один вопрос, мгновенная обратная связь. Так устроен каждый урок в приложении.</p>
            <div className="motion-progress" aria-label={`Вопрос ${question + 1} из ${questions.length}`}>
              <span style={{ width: `${((question + 1) / questions.length) * 100}%` }} />
            </div>
            <p className="motion-try-counter">Вопрос {question + 1} из {questions.length}</p>
          </div>
          <div className={`motion-exercise ${isCorrect ? "is-correct" : ""} ${isWrong ? "is-wrong" : ""}`}>
            <p className="motion-exercise-label">Переведите на английский</p>
            <h3>{current.prompt}</h3>
            <div className="motion-options">
              {current.options.map((option, index) => (
                <button
                  key={option}
                  type="button"
                  className={`motion-option ${selected === index ? "is-selected" : ""}`}
                  onClick={() => choose(index)}
                >
                  {option}
                </button>
              ))}
            </div>
            <div className="motion-feedback" aria-live="polite">
              {isCorrect && <span className="motion-feedback-ok">Верно · +10 XP</span>}
              {isWrong && <span className="motion-feedback-bad">{current.hint}</span>}
              {selected === null && <span>Нажмите вариант ответа</span>}
            </div>
            <button type="button" className="motion-btn motion-btn--primary motion-exercise-next" onClick={next}>
              {selected === null ? "Пропустить" : "Следующий вопрос"}
            </button>
          </div>
        </div>
      </section>

      <section className="motion-section wrap" id="plans">
        <div className="motion-section-head">
          <p className="motion-eyebrow">Тарифы</p>
          <h2>Начните бесплатно, останьтесь ради ритма</h2>
        </div>
        <div className="motion-plans">
          <article className="motion-plan">
            <h3>Бесплатно</h3>
            <p className="motion-plan-price">0 ₽</p>
            <ul>
              <li>Базовые уроки</li>
              <li>10 сообщений AI в день</li>
              <li>Одна проверка речи</li>
            </ul>
            <a href="/concept/motion/miniapp" className="motion-plan-btn">Начать</a>
          </article>
          <article className="motion-plan motion-plan--featured">
            <span className="motion-plan-badge">Популярный</span>
            <h3>Плюс</h3>
            <p className="motion-plan-price">299 ₽ <small>/ мес</small></p>
            <ul>
              <li>Все курсы и темы</li>
              <li>AI-репетитор без лимита</li>
              <li>Проверка произношения</li>
              <li>Оплата Telegram Stars</li>
            </ul>
            <a href="/concept/motion/miniapp" className="motion-plan-btn motion-plan-btn--bright">Попробовать Плюс</a>
          </article>
        </div>
      </section>

      <section className="motion-mini wrap">
        <div className="motion-mini-copy">
          <p className="motion-eyebrow">Всегда под рукой</p>
          <h2>Тот же ритм в Telegram</h2>
          <p className="motion-lead">Mini App открывается прямо в чате: урок, серия и прогресс — без поиска и пароля.</p>
          <a href="/concept/motion/miniapp" className="motion-btn motion-btn--primary">Открыть Mini App</a>
        </div>
        <div className="motion-mini-visual">
          <div className="motion-mini-orbit" aria-hidden="true" />
          <div className="motion-mini-card">
            <span className="motion-mini-card-label">Сегодня</span>
            <strong>5 фраз</strong>
            <span className="motion-mini-card-bar"><i /></span>
            <span className="motion-mini-card-foot">Цель дня · 80%</span>
          </div>
          <span className="motion-mini-pill">серия 7 дней</span>
        </div>
      </section>

      <footer className="motion-footer wrap">
        <span className="motion-logo">Фраза</span>
        <span>Учитесь понемногу — говорите свободно.</span>
        <a href="/concept">К выбору концепции</a>
      </footer>
    </main>
  );
}
