"use client";

import { useEffect, useState } from "react";
import { Mascot } from "@/components/Mascot";

type State = { status: "loading" | "ready" | "error" | "browser"; message: string; user?: any };
type Tab = "home" | "lesson" | "progress";

export function MiniAppClient() {
  const [state, setState] = useState<State>({ status: "loading", message: "Проверяем Telegram initData..." });
  const [tab, setTab] = useState<Tab>("home");

  useEffect(() => {
    const tg = (window as any).Telegram?.WebApp;
    const initData = tg?.initData;
    if (!initData) {
      setState({ status: "browser", message: "Открыто вне Telegram. Для полной авторизации откройте Mini App из бота." });
      return;
    }
    tg.ready?.();
    fetch("/api/telegram/init-data", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ initData }),
    })
      .then(async (r) => {
        const data = await r.json();
        if (!r.ok) throw new Error(data.error || "Ошибка авторизации");
        setState({ status: "ready", message: "Сессия создана через Telegram initData.", user: data.user });
      })
      .catch((e) => setState({ status: "error", message: e.message || "Ошибка авторизации" }));
  }, []);

  const statusText = state.status === "ready" ? "Внутри Telegram" : state.status === "loading" ? "Проверка..." : state.status === "error" ? "Ошибка" : "Браузер";
  const name = state.user?.name || state.user?.firstName;

  return (
    <div className="app-play">
      <header className="app-play-head">
        <span className="app-play-brand"><Mascot className="app-play-mascot-mini" /> Фраза</span>
        <div className="app-play-counters">
          <span>🔥 Mini App</span>
          <span>⚡ {statusText}</span>
          <span>♥ {state.status === "ready" ? "✓" : "—"}</span>
        </div>
      </header>

      {tab === "home" && (
        <section className="app-play-screen">
          <div className="app-play-hello">
            <div><span>{state.message}</span><h2>Продолжим?</h2></div>
            <Mascot mood="cheer" className="app-play-hello-mascot" />
          </div>

          <div className="app-play-goal">
            <div className="app-play-goal-icon">🎯</div>
            <div><strong>Цель дня</strong><span>Начните с первого урока</span></div>
            <i><em /></i>
          </div>

          <a href="/app" className="app-play-primary">{name ? `Привет, ${name}!` : "Открыть уроки"}</a>
          <p className="app-play-hint">Короткие уроки и живые фразы каждый день</p>

          <div className="app-play-path-mini">
            {["✓", "2", "3", "4", "5"].map((label, index) => (
              <span key={index} className={index === 0 ? "is-active" : ""}>{label}</span>
            ))}
          </div>
        </section>
      )}

      {tab === "lesson" && (
        <section className="app-play-screen">
          <div className="app-play-lesson-top"><span>Урок</span><span>Mini App</span></div>
          <div className="app-play-bar"><i style={{ width: "20%" }} /></div>
          <div className="app-play-question">
            <Mascot mood="happy" className="app-play-question-mascot" />
            <div><span>Переведите</span><h2>Я работаю в Москве</h2></div>
          </div>
          <div className="app-play-options">
            <a href="/app" className="play-choice is-correct">I work in Moscow</a>
            <a href="/app" className="play-choice">I am work in Moscow</a>
            <a href="/app" className="play-choice">I working in Moscow</a>
          </div>
          <p className="app-play-hint">Полный сценарий урока — в кабинете</p>
          <a href="/app" className="app-play-primary">Открыть упражнения</a>
        </section>
      )}

      {tab === "progress" && (
        <section className="app-play-screen">
          <div className="app-play-hello">
            <div><span>Ваш прогресс</span><h2>Серия и XP</h2></div>
            <Mascot mood="cheer" className="app-play-hello-mascot" />
          </div>

          <div className="app-play-skill">
            <span>🔥 Серия <b>в кабинете</b></span>
            <i><em style={{ width: "60%" }} /></i>
            <small>Статистика хранится в вашем аккаунте</small>
          </div>
          <div className="app-play-skill">
            <span>⚡ Уровень <b>A2 · XP</b></span>
            <i><em style={{ width: "40%" }} /></i>
            <small>Откройте кабинет, чтобы увидеть баллы</small>
          </div>

          <div className="app-play-badges">
            <span className="is-on">🔥</span><span className="is-on">🎯</span><span>💬</span><span>🏆</span>
          </div>

          <div className="app-play-stars">
            <div><strong>Фраза Плюс</strong><small>Все темы и AI-репетитор</small></div>
            <a href="/app/billing" className="play-btn play-btn--primary">★ Stars</a>
          </div>
        </section>
      )}

      <nav className="app-play-tabs" aria-label="Разделы Mini App">
        <button type="button" className={tab === "home" ? "is-active" : ""} onClick={() => setTab("home")} aria-current={tab === "home" ? "page" : undefined}>
          <span aria-hidden="true">⌂</span>Главная
        </button>
        <button type="button" className={tab === "lesson" ? "is-active" : ""} onClick={() => setTab("lesson")} aria-current={tab === "lesson" ? "page" : undefined}>
          <span aria-hidden="true">▷</span>Урок
        </button>
        <button type="button" className={tab === "progress" ? "is-active" : ""} onClick={() => setTab("progress")} aria-current={tab === "progress" ? "page" : undefined}>
          <span aria-hidden="true">★</span>Прогресс
        </button>
      </nav>
    </div>
  );
}
