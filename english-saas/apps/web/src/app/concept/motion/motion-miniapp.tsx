"use client";

import { useState } from "react";
import { PhoneFrame } from "../phone-frame";

type Tab = "home" | "lesson" | "progress";

const lessons = [
  { ru: "Я работаю в Москве", words: ["Moscow", "work", "I", "in"], answer: ["I", "work", "in", "Moscow"] },
  { ru: "Она читает книгу", words: ["book", "is", "reading", "She", "a"], answer: ["She", "is", "reading", "a", "book"] },
  { ru: "Давайте встретимся завтра", words: ["tomorrow", "Let's", "meet"], answer: ["Let's", "meet", "tomorrow"] },
];

const skills = [
  { name: "Речь", value: 72 },
  { name: "Грамматика", value: 58 },
  { name: "Словарь", value: 84 },
];

export function MotionMiniApp() {
  const [tab, setTab] = useState<Tab>("home");
  const [lesson, setLesson] = useState(0);
  const [picked, setPicked] = useState<number[]>([]);
  const [checked, setChecked] = useState<boolean | null>(null);
  const [stars, setStars] = useState(false);

  const current = lessons[lesson];
  const correct = checked === true;

  function pick(index: number) {
    setChecked(null);
    setPicked((value) => (value.includes(index) ? value.filter((item) => item !== index) : [...value, index]));
  }

  function check() {
    const phrase = picked.map((index) => current.words[index]).join(" ");
    setChecked(phrase === current.answer.join(" "));
  }

  function nextLesson() {
    setLesson((value) => (value + 1) % lessons.length);
    setPicked([]);
    setChecked(null);
  }

  return (
    <main className="mini-stage mini-stage--motion">
      <div className="mini-stage-bg" aria-hidden="true">
        <span />
        <span />
      </div>
      <div className="mini-stage-intro">
        <a href="/concept/motion" className="mini-back">← Назад к сайту</a>
        <h1>Mini App · Motion</h1>
        <p>Тот же язык, что и на сайте: содержательно, без лишних деталей.</p>
      </div>

      <PhoneFrame tone="motion">
        <div className="app-motion">
          <header className="app-motion-head">
            <span className="app-motion-brand"><i /> Фраза</span>
            <button type="button" className="app-motion-close" aria-label="Закрыть">✕</button>
          </header>

          {tab === "home" && (
            <section className="app-motion-screen">
              <p className="app-motion-hello">Привет, Аня</p>
              <h2 className="app-motion-title">Готовы продолжить?</h2>

              <div className="app-motion-goal">
                <svg viewBox="0 0 120 120" className="app-motion-ring" aria-hidden="true">
                  <circle cx="60" cy="60" r="48" className="ring-track" />
                  <circle cx="60" cy="60" r="48" className="ring-fill" />
                </svg>
                <div className="app-motion-goal-text">
                  <strong>4 / 5</strong>
                  <span>фраз сегодня</span>
                </div>
                <span className="app-motion-streak">🔥 7 дней</span>
              </div>

              <button type="button" className="app-motion-primary" onClick={() => setTab("lesson")}>
                Продолжить урок
              </button>

              <div className="app-motion-list">
                <span className="app-motion-list-title">Недавние фразы</span>
                <div><b>I'd like a coffee, please</b><small>вчера</small></div>
                <div><b>Let's meet tomorrow</b><small>сегодня</small></div>
              </div>
            </section>
          )}

          {tab === "lesson" && (
            <section className="app-motion-screen">
              <div className="app-motion-lesson-head">
                <span>Урок 3 · Знакомство</span>
                <span>{lesson + 1}/{lessons.length}</span>
              </div>
              <div className="app-motion-bar"><i style={{ width: `${((lesson + 1) / lessons.length) * 100}%` }} /></div>

              <p className="app-motion-task">Соберите перевод</p>
              <h2 className="app-motion-phrase">{current.ru}</h2>

              <div className={`app-motion-answer ${correct ? "is-correct" : ""} ${checked === false ? "is-wrong" : ""}`}>
                {picked.length ? (
                  picked.map((index) => (
                    <button key={index} type="button" onClick={() => pick(index)}>{current.words[index]}</button>
                  ))
                ) : (
                  <span>Нажимайте слова ниже</span>
                )}
              </div>

              <div className="app-motion-chips">
                {current.words.map((word, index) => (
                  <button
                    key={`${word}-${index}`}
                    type="button"
                    className={picked.includes(index) ? "is-picked" : ""}
                    onClick={() => pick(index)}
                  >
                    {word}
                  </button>
                ))}
              </div>

              <div className="app-motion-feedback" aria-live="polite">
                {checked === null && <span>Порядок слов имеет значение</span>}
                {correct && <span className="good">Верно · +10 XP</span>}
                {checked === false && <span className="bad">Попробуйте другой порядок</span>}
              </div>

              {correct ? (
                <button type="button" className="app-motion-primary" onClick={nextLesson}>Дальше</button>
              ) : (
                <button type="button" className="app-motion-primary" onClick={check} disabled={picked.length !== current.words.length}>
                  Проверить
                </button>
              )}
            </section>
          )}

          {tab === "progress" && (
            <section className="app-motion-screen">
              <p className="app-motion-hello">Ваш прогресс</p>
              <h2 className="app-motion-title">Восемь дней подряд</h2>

              <div className="app-motion-skills">
                {skills.map((skill) => (
                  <div key={skill.name} className="app-motion-skill">
                    <span>{skill.name}<b>{skill.value}%</b></span>
                    <i><em style={{ width: `${skill.value}%` }} /></i>
                  </div>
                ))}
              </div>

              <div className="app-motion-achievements">
                <span className="is-on">🔥</span>
                <span className="is-on">🎯</span>
                <span>💬</span>
                <span>🏆</span>
              </div>

              <div className="app-motion-stars">
                <div>
                  <strong>Фраза Плюс</strong>
                  <small>AI-репетитор и все темы</small>
                </div>
                <button type="button" onClick={() => setStars(true)}>{stars ? "Подключено" : "★ Stars"}</button>
              </div>
            </section>
          )}

          <nav className="app-motion-tabs" aria-label="Разделы Mini App">
            <button type="button" className={tab === "home" ? "is-active" : ""} onClick={() => setTab("home")}>
              <span aria-hidden="true">⌂</span>Главная
            </button>
            <button type="button" className={tab === "lesson" ? "is-active" : ""} onClick={() => setTab("lesson")}>
              <span aria-hidden="true">▷</span>Урок
            </button>
            <button type="button" className={tab === "progress" ? "is-active" : ""} onClick={() => setTab("progress")}>
              <span aria-hidden="true">◔</span>Прогресс
            </button>
          </nav>
        </div>
      </PhoneFrame>
    </main>
  );
}
