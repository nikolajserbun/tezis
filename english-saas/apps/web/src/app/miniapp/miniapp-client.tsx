"use client";

import { useEffect, useState } from "react";

type State = { status: "loading" | "ready" | "error" | "browser"; message: string; user?: any };

export function MiniAppClient() {
  const [state, setState] = useState<State>({ status: "loading", message: "Проверяем Telegram initData..." });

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

  return (
    <div className="mt-6 space-y-3">
      <div className={`rounded-xl p-4 ring-1 ${state.status === "ready" ? "bg-green-50 ring-green-200" : state.status === "error" ? "bg-red-50 ring-red-200" : "bg-white ring-slate-200"}`}>
        <div className="text-sm font-medium">Статус авторизации</div>
        <div className="mt-1 text-sm text-slate-700">{state.message}</div>
        {state.user && <div className="mt-2 text-xs text-slate-500">{state.user.name} · {state.user.role}</div>}
      </div>
      {["Today", "Lesson", "AI Chat", "Speaking", "Progress", "Profile"].map((x) => (
        <div key={x} className="rounded-xl bg-white p-4 ring-1 ring-slate-200">{x}</div>
      ))}
    </div>
  );
}
