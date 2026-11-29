"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Mascot } from "@/components/Mascot";
import type { CompletedCourse } from "./page";

type MiniUser = {
  id: string;
  name: string | null;
  email: string | null;
  role: string;
  onboardingCompleted: boolean;
  level: string;
  goal: string | null;
  studyMinutesPerDay: number;
};
type Tab = "login" | "onboarding" | "lesson" | "progress" | "completed";
type TelegramState = "checking" | "available" | "unavailable";
type AutoAuthState = "checking" | "loading" | "idle" | "error";

type Props = {
  initialUser: MiniUser | null;
  lessonHref: string;
  lessonTitle: string;
  completedTree: CompletedCourse[];
  botUsername: string;
};

const LEVELS = ["A1", "A2", "B1", "B2", "C1"] as const;
const GOALS = ["Путешествия", "Работа", "Экзамен", "Разговор"] as const;
const MINUTES = [10, 15, 20, 30] as const;

export function MiniAppClient({
  initialUser,
  lessonHref,
  lessonTitle,
  completedTree,
  botUsername,
}: Props) {
  const router = useRouter();
  const [user, setUser] = useState<MiniUser | null>(initialUser);
  const [tab, setTab] = useState<Tab>(initialUser ? (initialUser.onboardingCompleted ? "lesson" : "onboarding") : "login");
  const [telegram, setTelegram] = useState<TelegramState>("checking");
  const [autoAuth, setAutoAuth] = useState<AutoAuthState>(initialUser ? "idle" : "checking");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const autoAuthStarted = useRef(false);

  const [onboardingStep, setOnboardingStep] = useState(0);
  const [level, setLevel] = useState<string>(initialUser?.level ?? "A1");
  const [goal, setGoal] = useState<string>(initialUser?.goal ?? "");
  const [minutes, setMinutes] = useState<number>(initialUser?.studyMinutesPerDay ?? 15);

  const completedCount = completedTree.reduce(
    (sum, course) => sum + course.modules.reduce((total, module) => total + module.lessons.length, 0),
    0,
  );

  const applyUser = useCallback((next: Partial<MiniUser> & { id: string }) => {
    setUser((prev) => ({
      id: next.id,
      name: next.name ?? prev?.name ?? null,
      email: next.email ?? prev?.email ?? null,
      role: next.role ?? prev?.role ?? "STUDENT",
      onboardingCompleted: next.onboardingCompleted ?? prev?.onboardingCompleted ?? true,
      level: next.level ?? prev?.level ?? "A1",
      goal: next.goal ?? prev?.goal ?? null,
      studyMinutesPerDay: next.studyMinutesPerDay ?? prev?.studyMinutesPerDay ?? 15,
    }));
  }, []);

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
      applyUser({ ...data.user, id: String(data.user?.id ?? "") });
      setTab(data.user?.onboardingCompleted ? "lesson" : "onboarding");
      setAutoAuth("idle");
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Не удалось войти через Telegram");
      setAutoAuth("error");
    } finally {
      setBusy(false);
    }
  }, [applyUser, router]);

  const readTelegram = useCallback(() => {
    const tg = (window as any).Telegram?.WebApp;
    tg?.ready?.();
    tg?.expand?.();
    return tg?.initData ?? "";
  }, []);

  const acceptTelegram = useCallback((initData: string) => {
    setTelegram("available");
    if (initialUser) {
      setAutoAuth("idle");
    } else if (!autoAuthStarted.current) {
      autoAuthStarted.current = true;
      void authenticateWithInitData(initData);
    }
  }, [initialUser, authenticateWithInitData]);

  useEffect(() => {
    let cancelled = false;
    let timer: number | undefined;
    let attempts = 0;

    // The Telegram SDK can arrive slightly after hydration. Poll briefly so a
    // Mini App opened via the bot button authenticates without a manual retry.
    const check = () => {
      if (cancelled) return;
      const initData = readTelegram();
      if (initData) {
        acceptTelegram(initData);
        return;
      }
      attempts += 1;
      if (attempts <= 20) {
        timer = window.setTimeout(check, 150);
      } else {
        setTelegram("unavailable");
        setAutoAuth("idle");
      }
    };

    check();
    return () => {
      cancelled = true;
      if (timer) window.clearTimeout(timer);
    };
  }, [readTelegram, acceptTelegram]);

  const retryTelegram = () => {
    const initData = readTelegram();
    if (!initData) {
      setTelegram("unavailable");
      setError("Откройте Mini App кнопкой «Открыть обучение» в боте — только так Telegram передаст данные аккаунта.");
      return;
    }
    autoAuthStarted.current = false;
    setError("");
    acceptTelegram(initData);
  };

  useEffect(() => {
    if (initialUser) {
      applyUser(initialUser);
      setTab(initialUser.onboardingCompleted ? "lesson" : "onboarding");
      setAutoAuth("idle");
    }
  }, [initialUser, applyUser]);

  const finishOnboarding = async (skip = false) => {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/onboarding", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(skip ? { skip: true } : { level, goal, studyMinutesPerDay: minutes }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Не удалось сохранить настройки");
      setUser((prev) =>
        prev
          ? {
              ...prev,
              onboardingCompleted: true,
              level: data.profile?.level ?? level,
              goal: data.profile?.goal ?? goal,
              studyMinutesPerDay: data.profile?.studyMinutesPerDay ?? minutes,
            }
          : prev,
      );
      setTab("lesson");
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Не удалось сохранить настройки");
    } finally {
      setBusy(false);
    }
  };

  const loginWithTelegram = async () => {
    const initData = readTelegram();
    if (!initData) {
      setError("Откройте Mini App кнопкой «Открыть обучение» в боте.");
      return;
    }
    await authenticateWithInitData(initData);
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
          <p className="app-play-hint app-play-hint--left">Аккаунт создаётся автоматически, пароль не нужен.</p>

          {telegram === "available" ? (
            <button type="button" onClick={loginWithTelegram} className="app-play-primary" disabled={busy}>
              {busy ? "Входим..." : "Повторить"}
            </button>
          ) : telegram === "unavailable" && botUsername ? (
            <>
              <a href={`https://t.me/${botUsername}?start=menu`} className="app-play-primary" target="_blank" rel="noreferrer">
                Открыть бота
              </a>
              <button type="button" onClick={retryTelegram} className="app-play-primary" disabled={busy}>
                Проверить вход
              </button>
              <p className="app-play-hint">
                В боте нажмите /start, затем «Открыть обучение». Так Telegram передаст аккаунт в Mini App.
              </p>
            </>
          ) : null}
          {error && <div className="play-form-error">{error}</div>}
        </section>
      )}

      {tab === "onboarding" && (
        <section className="app-play-screen app-play-onboarding">
          <div className="app-play-hello">
            <div><span>Шаг {onboardingStep + 1} из 3</span><h2>Настроим обучение</h2></div>
            <Mascot mood="cheer" className="app-play-hello-mascot" />
          </div>

          {onboardingStep === 0 && (
            <>
              <p className="app-play-hint app-play-hint--left">С какого уровня начнём?</p>
              <div className="app-play-onb-grid">
                {LEVELS.map((item) => (
                  <button key={item} type="button" className="app-play-onb-choice" onClick={() => { setLevel(item); setOnboardingStep(1); }}>
                    {item}
                  </button>
                ))}
              </div>
            </>
          )}

          {onboardingStep === 1 && (
            <>
              <p className="app-play-hint app-play-hint--left">Зачем вам английский?</p>
              <div className="app-play-onb-grid">
                {GOALS.map((item) => (
                  <button key={item} type="button" className="app-play-onb-choice" onClick={() => { setGoal(item); setOnboardingStep(2); }}>
                    {item}
                  </button>
                ))}
              </div>
            </>
          )}

          {onboardingStep === 2 && (
            <>
              <p className="app-play-hint app-play-hint--left">Сколько минут в день занимаемся?</p>
              <div className="app-play-onb-grid">
                {MINUTES.map((item) => (
                  <button key={item} type="button" className="app-play-onb-choice" onClick={() => { setMinutes(item); void finishOnboarding(); }}>
                    {item} мин
                  </button>
                ))}
              </div>
            </>
          )}

          <button type="button" className="app-play-onb-skip" onClick={() => void finishOnboarding(true)} disabled={busy}>
            Пропустить и начать уроки
          </button>
          {error && <div className="play-form-error">{error}</div>}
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
            <span>⚡ Уровень <b>{user?.level ?? "A1"} · {user?.studyMinutesPerDay ?? 15} мин/день</b></span>
            <i><em style={{ width: "40%" }} /></i>
            <small>{user?.goal ? `Цель: ${user.goal}` : "Цель не выбрана"}</small>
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

      {user && tab !== "onboarding" && (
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
