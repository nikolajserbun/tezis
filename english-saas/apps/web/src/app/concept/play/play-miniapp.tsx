"use client";

import { useState } from "react";
import { PhoneFrame } from "../phone-frame";
import { Mascot } from "../mascot";

type Tab = "home" | "lesson" | "progress";

const questions = [
  { ru: "Я работаю в Москве", options: ["I work in Moscow", "I am work in Moscow", "I working Moscow"], answer: 0, tip: "I work — настоящее простое." },
  { ru: "У меня есть собака", options: ["I have a dog", "I am have dog", "I has dog"], answer: 0, tip: "У меня есть → I have." },
  { ru: "Она любит музыку", options: ["She like music", "She likes music", "She liking music"], answer: 1, tip: "She → likes." },
];

export function PlayMiniApp() {
  const [tab, setTab] = useState<Tab>("home");
  const [question, setQuestion] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [hearts, setHearts] = useState(5);
  const [stars, setStars] = useState(false);

  const current = questions[question];
  const correct = selected === current.answer;
  const wrong = selected !== null && !correct;

  function answer(index: number) {
    if (selected !== null) return;
    setSelected(index);
    if (index !== current.answer) setHearts((value) => Math.max(0, value - 1));
  }

  function next() {
    setQuestion((value) => (value + 1) % questions.length);
    setSelected(null);
  }

  return (
    <main className="mini-stage mini-stage--play">
      <div className="mini-stage-bg mini-stage-bg--play" aria-hidden="true">
        <span />
        <span />
      </div>
      <div className="mini-stage-intro">
        <a href="/concept/play" className="mini-back">← Назад к сайту</a>
        <h1>Mini App · Игра</h1>
        <p>Крупные кнопки, персонаж и мгновенная награда за каждый шаг.</p>
      </div>

      <PhoneFrame tone="play">
        <div className="app-play">
          <header className="app-play-head">
            <span className="app-play-brand"><Mascot className="app-play-mascot-mini" /> Фраза</span>
            <div className="app-play-counters">
              <span>🔥 7</span>
              <span>⚡ {340 + question * 10}</span>
              <span>♥ {hearts}</span>
            </div>
          </header>

          {tab === "home" && (
            <section className="app-play-screen">
              <div className="app-play-hello">
                <div><span>Привет, Аня!</span><h2>Продолжим?</h2></div>
                <Mascot mood="cheer" className="app-play-hello-mascot" />
              </div>

              <div className="app-play-goal">
                <div className="app-play-goal-icon">🎯</div>
                <div><strong>Цель дня</strong><span>4 из 5 фраз</span></div>
                <i><em /></i>
              </div>

              <button type="button" className="app-play-primary" onClick={() => setTab("lesson")}>
                Урок 3 · Знакомство
              </button>
              <p className="app-play-hint">Ещё 5 минут — и цель дня достигнута</p>

              <div className="app-play-path-mini">
                {["✓", "✓", "3", "4", "5"].map((label, index) => (
                  <span key={index} className={index === 2 ? "is-active" : ""}>{label}</span>
                ))}
              </div>
            </section>
          )}

          {tab === "lesson" && (
            <section className="app-play-screen">
              <div className="app-play-lesson-top">
                <span>Урок 3</span>
                <span>{question + 1} / {questions.length}</span>
              </div>
              <div className="app-play-bar"><i style={{ width: `${((question + 1) / questions.length) * 100}%` }} /></div>

              <div className="app-play-question">
                <Mascot mood={correct ? "cheer" : wrong ? "oops" : "happy"} className="app-play-question-mascot" />
                <div><span>Переведите</span><h2>{current.ru}</h2></div>
              </div>

              <div className="app-play-options">
                {current.options.map((option, index) => (
                  <button
                    key={option}
                    type="button"
                    className={selected === index ? (correct ? "is-correct" : "is-wrong") : ""}
                    onClick={() => answer(index)}
                  >
                    {option}
                  </button>
                ))}
              </div>

              <div className="app-play-feedback" aria-live="polite">
                {selected === null && <span>Нажмите на ответ</span>}
                {correct && <span className="good">Верно! +10 XP</span>}
                {wrong && <span className="bad">{current.tip}</span>}
              </div>

              {correct ? (
                <button type="button" className="app-play-primary" onClick={next}>Дальше</button>
              ) : (
                <button type="button" className="app-play-primary" onClick={next} disabled={selected === null}>
                  {selected === null ? "Пропустить" : "Попробовать ещё"}
                </button>
              )}
            </section>
          )}

          {tab === "progress" && (
            <section className="app-play-screen">
              <div className="app-play-hello">
                <div><span>Ваш прогресс</span><h2>Серия 7 дней</h2></div>
                <Mascot mood="cheer" className="app-play-hello-mascot" />
              </div>

              <div className="app-play-skill">
                <span>🔥 Серия <b>7 дней</b></span>
                <i><em style={{ width: "78%" }} /></i>
                <small>Рекорд — 12 дней</small>
              </div>
              <div className="app-play-skill">
                <span>⚡ Уровень <b>A2 · 340 XP</b></span>
                <i><em style={{ width: "62%" }} /></i>
                <small>До B1 — 660 XP</small>
              </div>

              <div className="app-play-badges">
                <span className="is-on">🔥</span><span className="is-on">🎯</span><span>💬</span><span>🏆</span>
              </div>

              <div className="app-play-stars">
                <div><strong>Фраза Плюс</strong><small>Все темы и AI-репетитор</small></div>
                <button type="button" onClick={() => setStars(true)}>{stars ? "Есть" : "★ Stars"}</button>
              </div>
            </section>
          )}

          <nav className="app-play-tabs" aria-label="Разделы Mini App">
            <button type="button" className={tab === "home" ? "is-active" : ""} onClick={() => setTab("home")}>
              <span aria-hidden="true">⌂</span>Главная
            </button>
            <button type="button" className={tab === "lesson" ? "is-active" : ""} onClick={() => setTab("lesson")}>
              <span aria-hidden="true">▷</span>Урок
            </button>
            <button type="button" className={tab === "progress" ? "is-active" : ""} onClick={() => setTab("progress")}>
              <span aria-hidden="true">★</span>Прогресс
            </button>
          </nav>
        </div>
      </PhoneFrame>
    </main>
  );
}
