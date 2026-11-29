"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Mascot } from "@/components/Mascot";
import { TelegramLoginWidget } from "@/components/TelegramLoginWidget";
import type { CompletedCourse } from "./page";

type MiniUser = { id: string; name: string | null; email: string | null; role: string };
type Tab = "login" | "lesson" | "progress" | "completed";
type TelegramState = "checking" | "available" | "unavailable";
type AutoAuthState = "checking" | "loading" | "idle" | "error";

type Props = {
  initialUser: MiniUser | null;
  lessonHref: string;
  lessonTitle: string;
  completedTree: CompletedCourse[];
  botUsername: string;
  telegramAuthUrl: string;
};

export function MiniAppClient({
  initialUser,
  lessonHref,
  lessonTitle,
  completedTree,
  botUsername,
  telegramAuthUrl,
}: Props) {
  const router = useRouter();
  const [user, setUser] = useState<MiniUser | null>(initialUser);
  const [tab, setTab] = useState<Tab>(initialUser ? "lesson" : "login");
  const [telegram, setTelegram] = useState<TelegramState>("checking");
  const [autoAuth, setAutoAuth] = useState<AutoAuthState>(initialUser ? "idle" : "checking");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const autoAuthStarted = useRef(false);

  const completedCount = completedTree.reduce(
    (sum, course) => sum + course.modules.reduce((total, module) => total + module.lessons.length, 0),
    0,
  );

  const authenticateWithInitData = useCallback(async (initData: string) => {
    setBusy(true);
    setError("");
    setAutoAuth("loading");
    try {
      const res = await fetch("/api/telegram/init-data", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ initData }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Не удалось войти через Telegram");
      setUser({
        id: String(data.user?.id ?? ""),
        name: data.user?.name ?? null,
        email: null,
        role: data.user?.role ?? "STUDENT",
      });
      setTab("lesson");
      setAutoAuth("idle");
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Не удалось войти через Telegram");
      setAutoAuth("error");
    } finally {
      setBusy(false);
    }
  }, [router]);

  useEffect(() => {
    const tg = (window as any).Telegram?.WebApp;
    tg?.ready?.();
    tg?.expand?.();
    const initData = tg?.initData;

    if (initData) {
      setTelegram("available");
      if (initialUser) {
        setAutoAuth("idle");
      } else if (!autoAuthStarted.current) {
        autoAuthStarted.current = true;
        void authenticateWithInitData(initData);
      }
    } else {
      setTelegram("unavailable");
      setAutoAuth("idle");
    }
  }, [initialUser, authenticateWithInitData]);

  useEffect(() => {
    if (initialUser) {
      setUser(initialUser);
      setTab("lesson");
      setAutoAuth("idle");
    }
  }, [initialUser]);

  const finishLogin = (next: any) => {
    setUser({
      id: String(next?.id ?? ""),
      name: next?.name ?? null,
      email: next?.email ?? null,
      role: next?.role ?? "STUDENT",
    });
    setError("");
    setTab("lesson");
  };

  const loginWithTelegram = async () => {
    const initData = (window as any).Telegram?.WebApp?.initData;
    if (!initData) {
      setError("Откройте Mini App из Telegram, чтобы войти через аккаунт бота.");
      return;
    }
    await authenticateWithInitData(initData);
  };

  const loginWithPassword = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Не удалось войти");
      finishLogin(data.user);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Не удалось войти");
    } finally {
      setBusy(false);
    }
  };

  const statusText = user ? "В аккаунте" : "Вход";

  return (
    <div className="app-play">
      <header className="app-play-head">
        <span className="app-play-brand"><Mascot className="app-play-mascot-mini" /> Реплика</span>
        <div className="app-play-counters">
          <span>🔥 Mini App</span>
          <span>⚡ {statusText}</span>
          <span>♥ {user ? "✓" : "—"}</span>
        </div>
      </header>

      {tab === "login" && (autoAuth === "checking" || autoAuth === "loading") && (
        <section className="app-play-screen app-play-auto">
          <Mascot mood="cheer" className="app-play-auto-mascot" />
          <h2>{autoAuth === "checking" ? "Проверяем Telegram..." : "Создаём аккаунт..."}</h2>
          <p>Входим через бота — это займёт пару секунд.</p>
        </section>
      )}

      {tab === "login" && autoAuth !== "checking" && autoAuth !== "loading" && (
        <section className="app-play-screen">
          <div className="app-play-hello">
            <div><span>{autoAuth === "error" ? "Не вышло автоматически" : "Сначала вход"}</span><h2>Войдите в аккаунт</h2></div>
            <Mascot mood="cheer" className="app-play-hello-mascot" />
          </div>
          <p className="app-play-hint app-play-hint--left">После входа сразу откроется урок.</p>

          {telegram === "available" ? (
            <button type="button" onClick={loginWithTelegram} className="app-play-primary" disabled={busy}>
              {busy ? "Входим..." : autoAuth === "error" ? "Повторить вход через Telegram" : "Войти через Telegram"}
            </button>
          ) : telegram === "unavailable" && botUsername ? (
            <TelegramLoginWidget
              bot={botUsername}
              authUrl={telegramAuthUrl}
              label="Войти или зарегистрироваться через Telegram"
            />
          ) : null}

          <div className="app-play-login-card">
            <form onSubmit={loginWithPassword} className="play-form">
              <label className="play-field">Email
                <input
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  className="play-input"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </label>
              <label className="play-field">Пароль
                <input
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  required
                  className="play-input"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </label>
              {error && <div className="play-form-error">{error}</div>}
              <button type="submit" className="play-btn play-btn--primary" disabled={busy}>
                {busy ? "Входим..." : "Войти"}
              </button>
            </form>
          </div>

          <p className="app-play-hint">
            Нет аккаунта? <a href="/register" className="play-link">Зарегистрироваться</a>
          </p>
        </section>
      )}

      {tab === "lesson" && (
        <section className="app-play-screen">
          <div className="app-play-lesson-top"><span>{lessonTitle}</span><span>Mini App</span></div>
          <div className="app-play-bar"><i style={{ width: "20%" }} /></div>
          <div className="app-play-question">
            <Mascot mood="happy" className="app-play-question-mascot" />
            <div><span>Переведите</span><h2>Я работаю в Москве</h2></div>
          </div>
          <div className="app-play-options">
            <a href={lessonHref} className="play-choice is-correct">I work in Moscow</a>
            <a href={lessonHref} className="play-choice">I am work in Moscow</a>
            <a href={lessonHref} className="play-choice">I working in Moscow</a>
          </div>
          <p className="app-play-hint">Полный сценарий урока — в кабинете</p>
          <a href={lessonHref} className="app-play-primary">Открыть упражнения</a>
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

          <button type="button" className="app-play-tree-link" onClick={() => setTab("completed")}>
            ✓ Пройденные уроки <b>{completedCount}</b> · посмотреть и повторить →
          </button>

          <div className="app-play-badges">
            <span className="is-on">🔥</span><span className="is-on">🎯</span><span>💬</span><span>🏆</span>
          </div>

          <div className="app-play-stars">
            <div><strong>Реплика Плюс</strong><small>Все темы и AI-репетитор</small></div>
            <a href="/app/billing" className="play-btn play-btn--primary">★ Stars</a>
          </div>
        </section>
      )}

      {tab === "completed" && (
        <section className="app-play-screen">
          <div className="app-play-hello">
            <div><span>Ваш путь</span><h2>Пройденные уроки</h2></div>
            <Mascot mood="cheer" className="app-play-hello-mascot" />
          </div>

          {completedCount === 0 ? (
            <div className="app-play-empty">
              <p>Вы ещё не прошли ни одного урока.</p>
              <button type="button" className="play-btn play-btn--primary" onClick={() => setTab("lesson")}>
                К текущему уроку
              </button>
            </div>
          ) : (
            <div className="app-play-tree">
              {completedTree.map((course) => (
                <div key={course.id} className="app-play-tree-course">
                  <div className="app-play-tree-course-head">
                    <strong>{course.title}</strong>
                    <small>{course.level}</small>
                  </div>
                  {course.modules.map((module) => (
                    <div key={module.id} className="app-play-tree-module">
                      <div className="app-play-tree-module-head">{module.order}. {module.title}</div>
                      {module.lessons.map((lesson) => (
                        <a key={lesson.id} href={lesson.href} className="app-play-tree-lesson">
                          <span className="app-play-tree-check" aria-hidden="true">✓</span>
                          <span className="app-play-tree-text">
                            <b>{lesson.order}. {lesson.title}</b>
                            <small>{lesson.minutes} мин · баллы {lesson.score}</small>
                          </span>
                          <span className="app-play-tree-again">Пройти снова →</span>
                        </a>
                      ))}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {user && (
        <nav className="app-play-tabs" aria-label="Разделы Mini App">
          <button type="button" className={tab === "lesson" ? "is-active" : ""} onClick={() => setTab("lesson")} aria-current={tab === "lesson" ? "page" : undefined}>
            <span aria-hidden="true">▷</span>Урок
          </button>
          <button type="button" className={tab === "completed" ? "is-active" : ""} onClick={() => setTab("completed")} aria-current={tab === "completed" ? "page" : undefined}>
            <span aria-hidden="true">✓</span>Пройденное
          </button>
          <button type="button" className={tab === "progress" ? "is-active" : ""} onClick={() => setTab("progress")} aria-current={tab === "progress" ? "page" : undefined}>
            <span aria-hidden="true">★</span>Прогресс
          </button>
        </nav>
      )}
    </div>
  );
}
