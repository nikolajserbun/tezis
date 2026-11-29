"use client";

import { useState } from "react";
import { Mascot } from "../mascot";

const path = [
  { title: "Приветствие", state: "done" },
  { title: "Кто это?", state: "done" },
  { title: "Знакомство", state: "active" },
  { title: "Работа", state: "next" },
  { title: "Кафе", state: "next" },
];

const questions = [
  { ru: "Я работаю в Москве", options: ["I work in Moscow", "I am work in Moscow", "I working Moscow"], answer: 0, tip: "I work — простое настоящее." },
  { ru: "У меня есть собака", options: ["I have a dog", "I am have dog", "I has dog"], answer: 0, tip: "У меня есть → I have." },
  { ru: "Она любит музыку", options: ["She like music", "She likes music", "She liking music"], answer: 1, tip: "She → likes, с окончанием -s." },
];

export function PlaySite() {
  const [node, setNode] = useState(2);
  const [question, setQuestion] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [xp, setXp] = useState(340);

  const current = questions[question];
  const correct = selected === current.answer;
  const wrong = selected !== null && !correct;

  function answer(index: number) {
    if (selected !== null) return;
    setSelected(index);
    if (index === current.answer) setXp((value) => value + 10);
  }

  function next() {
    setQuestion((value) => (value + 1) % questions.length);
    setSelected(null);
  }

  return (
    <main className="play">
      <header className="play-nav wrap">
        <a href="#top" className="play-logo">
          <span className="play-logo-mark"><Mascot className="play-logo-mascot" /></span>
          Фраза
        </a>
        <nav className="play-nav-links" aria-label="Разделы">
          <a href="#path">Путь</a>
          <a href="#lesson">Урок</a>
          <a href="#plans">Тарифы</a>
        </nav>
        <div className="play-nav-actions">
          <a href="#lesson" className="play-nav-login">Войти</a>
          <a href="/concept/play/miniapp" className="play-nav-cta">Играть в Mini App</a>
        </div>
      </header>

      <section className="play-hero wrap" id="top">
        <div className="play-hero-copy">
          <span className="play-hero-badge">Сегодня · урок 3 из 5</span>
          <h1>Учите язык.<br />Копите серию.</h1>
          <p>Короткие уроки, понятные вопросы и маленькая победа после каждого ответа. Пять минут — и вы уже говорите.</p>
          <div className="play-hero-actions">
            <a href="/concept/play/miniapp" className="play-btn play-btn--primary">Начать урок</a>
            <a href="#path" className="play-btn play-btn--light">Посмотреть путь</a>
          </div>
          <div className="play-stats">
            <span>🔥 <b>7 дней</b></span>
            <span>⚡ <b>{xp} XP</b></span>
            <span>♥ <b>5</b></span>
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
              <span>I working Moscow</span>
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
            <button
              key={item.title}
              type="button"
              className={`play-node play-node--${item.state} ${node === index ? "is-current" : ""}`}
              onClick={() => setNode(index)}
            >
              <span className="play-node-icon">{item.state === "done" ? "✓" : index + 1}</span>
              <span className="play-node-title">{item.title}</span>
            </button>
          ))}
        </div>
        <div className="play-node-detail">
          <span>Урок {node + 1} · {path[node].title}</span>
          <a href="/concept/play/miniapp">{path[node].state === "done" ? "Повторить" : "Начать"} →</a>
        </div>
      </section>

      <section className="play-section wrap" id="lesson">
        <div className="play-lesson">
          <div className={`play-lesson-card ${correct ? "is-correct" : ""} ${wrong ? "is-wrong" : ""}`}>
            <div className="play-lesson-top">
              <span className="play-lesson-count">Вопрос {question + 1} из {questions.length}</span>
              <span className="play-lesson-hearts">♥ ♥ ♥ ♥ ♥</span>
            </div>
            <div className="play-lesson-progress"><i style={{ width: `${((question + 1) / questions.length) * 100}%` }} /></div>
            <h3>Переведите фразу</h3>
            <p className="play-lesson-prompt">{current.ru}</p>
            <div className="play-lesson-options">
              {current.options.map((option, index) => (
                <button
                  key={option}
                  type="button"
                  className={selected === index ? "is-selected" : ""}
                  onClick={() => answer(index)}
                >
                  {option}
                </button>
              ))}
            </div>
            <div className="play-lesson-feedback" aria-live="polite">
              {selected === null && <span>Выберите один вариант</span>}
              {correct && <span className="good">Верно! {current.tip}</span>}
              {wrong && <span className="bad">Почти. {current.tip}</span>}
            </div>
            <button type="button" className="play-btn play-btn--primary play-lesson-next" onClick={next}>
              {selected === null ? "Пропустить" : "Дальше"}
            </button>
          </div>
          <div className="play-lesson-side">
            <Mascot mood={correct ? "cheer" : wrong ? "oops" : "happy"} className="play-lesson-mascot" />
            <h3>{correct ? "Так держать!" : wrong ? "Ничего, попробуйте ещё" : "Давайте разберёмся"}</h3>
            <p>{correct ? "Каждый верный ответ — шаг к свободной речи." : "Ошибки — часть тренировки. Следующий вопрос поможет закрепить."}</p>
            <div className="play-side-xp">⚡ {xp} XP</div>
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
            <a href="/concept/play/miniapp" className="play-plan-btn">Начать</a>
          </article>
          <article className="play-plan play-plan--featured">
            <span className="play-plan-badge">Лучший выбор</span>
            <h3>Плюс</h3>
            <p className="play-plan-price">299 ₽ <small>/ мес</small></p>
            <ul><li>Все темы и курсы</li><li>AI-репетитор без лимита</li><li>Проверка речи</li><li>Оплата Stars</li></ul>
            <a href="/concept/play/miniapp" className="play-plan-btn play-plan-btn--bright">Попробовать</a>
          </article>
        </div>
      </section>

      <section className="play-mini wrap">
        <div className="play-mini-visual">
          <div className="play-mini-card">
            <span>Урок 3 · Знакомство</span>
            <strong>Продолжить</strong>
            <i><em /></i>
          </div>
          <Mascot className="play-mini-mascot" />
        </div>
        <div className="play-mini-copy">
          <h2>В Telegram ещё удобнее</h2>
          <p>Mini App открывается в чате: та же серия, тот же персонаж, тот же ритм.</p>
          <a href="/concept/play/miniapp" className="play-btn play-btn--primary">Открыть Mini App</a>
        </div>
      </section>

      <footer className="play-footer wrap">
        <span className="play-logo">Фраза</span>
        <span>Маленькие шаги каждый день.</span>
        <a href="/concept">К выбору концепции</a>
      </footer>
    </main>
  );
}
