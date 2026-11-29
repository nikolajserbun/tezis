"use client";

import { useEffect, useState } from "react";
import { PhoneFrame } from "../phone-frame";
import { Mascot } from "../mascot";
import { NEXT_LEVEL_XP, path, questions, START_XP } from "./data";

type Tab = "home" | "lesson" | "progress";

export function PlayMiniApp() {
  const [tab, setTab] = useState<Tab>("home");
  const [lessonNumber, setLessonNumber] = useState(3);
  const [question, setQuestion] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [hearts, setHearts] = useState(5);
  const [completed, setCompleted] = useState<number[]>([]);
  const [stars, setStars] = useState(false);

  useEffect(() => {
    const requested = Number(new URLSearchParams(window.location.search).get("lesson"));
    if (Number.isInteger(requested) && requested >= 1 && requested <= path.length) {
      setLessonNumber(requested);
    }
  }, []);

  const current = questions[question];
  const correct = selected === current.answer;
  const wrong = selected !== null && !correct;
  const outOfHearts = hearts === 0;
  const xp = START_XP + completed.length * 10;
  const lessonTitle = path[lessonNumber - 1].title;

  function answer(index: number) {
    if (correct || outOfHearts || selected === index) return;
    setSelected(index);
    if (index === current.answer) {
      setCompleted((value) => (value.includes(question) ? value : [...value, question]));
    } else {
      setHearts((value) => Math.max(0, value - 1));
    }
  }

  function retry() {
    setSelected(null);
  }

  function next() {
    setQuestion((value) => (value + 1) % questions.length);
    setSelected(null);
  }

  function restart() {
    setHearts(5);
    setQuestion(0);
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
              <span>⚡ {xp}</span>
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
                Урок {lessonNumber} · {lessonTitle}
              </button>
              <p className="app-play-hint">Ещё 5 минут — и цель дня достигнута</p>

              <div className="app-play-path-mini">
                {path.map((item, index) => (
                  <span key={item.title} className={index + 1 === lessonNumber ? "is-active" : ""}>
                    {item.state === "done" ? "✓" : index + 1}
                  </span>
                ))}
              </div>
            </section>
          )}

          {tab === "lesson" && (
            <section className="app-play-screen">
              <div className="app-play-lesson-top">
                <span>Урок {lessonNumber} · {lessonTitle}</span>
                <span>{question + 1} / {questions.length}</span>
              </div>
              <div className="app-play-bar"><i style={{ width: `${((question + 1) / questions.length) * 100}%` }} /></div>

              <div className="app-play-question">
                <Mascot mood={outOfHearts || wrong ? "oops" : correct ? "cheer" : "happy"} className="app-play-question-mascot" />
                <div><span>Переведите</span><h2>{current.ru}</h2></div>
              </div>

              <div className="app-play-options">
                {current.options.map((option, index) => (
                  <button
                    key={option}
                    type="button"
                    className={selected === index ? (correct ? "is-correct" : "is-wrong") : ""}
                    onClick={() => answer(index)}
                    disabled={correct || outOfHearts}
                    style={{ opacity: correct || outOfHearts ? 0.55 : 1 }}
                  >
                    {option}
                  </button>
                ))}
              </div>

              <div className="app-play-feedback" aria-live="polite">
                {outOfHearts && <span className="bad">Сердечки закончились. Начните заново.</span>}
                {!outOfHearts && correct && <span className="good">Верно! +10 XP · {current.tip}</span>}
                {!outOfHearts && wrong && <span className="bad">Не совсем. {current.tip}</span>}
                {!outOfHearts && selected === null && <span>Нажмите на ответ</span>}
              </div>

              {outOfHearts ? (
                <button type="button" className="app-play-primary" onClick={restart}>Начать заново</button>
              ) : correct ? (
                <button type="button" className="app-play-primary" onClick={next}>Дальше</button>
              ) : wrong ? (
                <button type="button" className="app-play-primary" onClick={retry}>Попробовать ещё</button>
              ) : (
                <button type="button" className="app-play-primary" onClick={next}>Пропустить</button>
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
                <span>⚡ Уровень <b>A2 · {xp} XP</b></span>
                <i><em style={{ width: "62%" }} /></i>
                <small>До B1 — {Math.max(0, NEXT_LEVEL_XP - xp)} XP</small>
              </div>

              <div className="app-play-badges">
                <span className="is-on">🔥</span><span className="is-on">🎯</span><span>💬</span><span>🏆</span>
              </div>

              <div className="app-play-stars">
                <div><strong>Фраза Плюс</strong><small>Все темы и AI-репетитор</small></div>
                <button type="button" onClick={() => setStars(true)} aria-pressed={stars}>
                  {stars ? "Подключено" : "★ Stars"}
                </button>
              </div>
            </section>
          )}

          <nav className="app-play-tabs" aria-label="Разделы Mini App">
            <button
              type="button"
              className={tab === "home" ? "is-active" : ""}
              onClick={() => setTab("home")}
              aria-current={tab === "home" ? "page" : undefined}
            >
              <span aria-hidden="true">⌂</span>Главная
            </button>
            <button
              type="button"
              className={tab === "lesson" ? "is-active" : ""}
              onClick={() => setTab("lesson")}
              aria-current={tab === "lesson" ? "page" : undefined}
            >
              <span aria-hidden="true">▷</span>Урок
            </button>
            <button
              type="button"
              className={tab === "progress" ? "is-active" : ""}
              onClick={() => setTab("progress")}
              aria-current={tab === "progress" ? "page" : undefined}
            >
              <span aria-hidden="true">★</span>Прогресс
            </button>
          </nav>
        </div>
      </PhoneFrame>
    </main>
  );
}
