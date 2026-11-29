"use client";

import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { Mascot } from "@/components/Mascot";

export type UsageSummary = {
  planCode: string;
  lessonsUsed: number;
  lessonsLimit: number | null;
  lessonsLeft: number | null;
  neuronsUsed: number;
  neuronsLimit: number;
  neuronsLeft: number;
};

type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
};

type Props = { usage: UsageSummary | null };

export function MiniChat({ usage }: Props) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [left, setLeft] = useState(usage?.neuronsLeft ?? 0);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!usage) return;
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch("/api/ai/tutor");
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error ?? "Не удалось загрузить чат");
        if (cancelled) return;
        setConversationId(data.conversationId ?? null);
        setMessages(Array.isArray(data.messages) ? data.messages : []);
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : "Не удалось загрузить чат");
      }
    })();
    return () => { cancelled = true; };
  }, [usage]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [messages, busy]);

  useEffect(() => {
    if (usage) setLeft(usage.neuronsLeft);
  }, [usage]);

  const send = async (event: FormEvent) => {
    event.preventDefault();
    const text = input.trim();
    if (!text || busy) return;
    setBusy(true);
    setError("");
    setInput("");
    const localId = `local-${Date.now()}`;
    setMessages((current) => [...current, { id: localId, role: "user", content: text, createdAt: new Date().toISOString() }]);

    try {
      const res = await fetch("/api/ai/tutor", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ message: text, conversationId: conversationId ?? undefined }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Не удалось получить ответ");
      setConversationId(data.conversationId ?? conversationId);
      setMessages((current) => [
        ...current.filter((m) => m.id !== localId),
        { id: localId, role: "user", content: text, createdAt: new Date().toISOString() },
        data.message as ChatMessage,
      ]);
      if (typeof data.usage?.left === "number") setLeft(data.usage.left);
    } catch (e) {
      setMessages((current) => current.filter((m) => m.id !== localId));
      setInput(text);
      setError(e instanceof Error ? e.message : "Не удалось получить ответ");
    } finally {
      setBusy(false);
    }
  };

  const clear = async () => {
    setBusy(true);
    setError("");
    try {
      const query = conversationId ? `?conversationId=${encodeURIComponent(conversationId)}` : "";
      const res = await fetch(`/api/ai/tutor${query}`, { method: "DELETE" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Не удалось очистить чат");
      setMessages([]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Не удалось очистить чат");
    } finally {
      setBusy(false);
    }
  };

  if (!usage) {
    return (
      <section className="app-play-screen">
        <div className="app-play-hello">
          <div><span>AI-репетитор</span><h2>Чат</h2></div>
          <Mascot mood="oops" className="app-play-hello-mascot" />
        </div>
        <p className="app-play-hint">Откройте Mini App кнопкой в боте, чтобы войти через Telegram.</p>
      </section>
    );
  }

  if (usage.neuronsLimit === 0) {
    return (
      <section className="app-play-screen">
        <div className="app-play-hello">
          <div><span>AI-репетитор</span><h2>Чат</h2></div>
          <Mascot mood="oops" className="app-play-hello-mascot" />
        </div>
        <p className="app-play-hint">На бесплатном тарифе AI-чат недоступен. Оформите Stars-подписку, чтобы задавать вопросы репетитору.</p>
        <a href="/app/billing" className="app-play-primary">Открыть тарифы</a>
      </section>
    );
  }

  return (
    <section className="app-play-screen mini-chat-screen">
      <div className="app-play-hello">
        <div><span>AI-репетитор</span><h2>Чат</h2></div>
        <Mascot mood="happy" className="app-play-hello-mascot" />
      </div>
      <p className="app-play-hint">Задайте вопрос по английскому. Осталось нейронов: <b>{left.toFixed(1)}</b> из {usage.neuronsLimit} на сегодня.</p>

      <div className="mini-chat-log" aria-live="polite">
        {messages.length === 0 && !busy && (
          <div className="mini-chat-empty">Начните разговор — напишите, что непонятно.</div>
        )}
        {messages.map((m) => (
          <div key={m.id} className={`mini-chat-row ${m.role === "user" ? "is-user" : "is-assistant"}`}>
            <div className="mini-chat-bubble">{m.content}</div>
          </div>
        ))}
        {busy && <div className="mini-chat-row is-assistant"><div className="mini-chat-bubble is-typing">Репетитор печатает…</div></div>}
        <div ref={bottomRef} />
      </div>

      {error && <div className="play-form-error" role="alert">{error}</div>}

      <form onSubmit={(event) => void send(event)} className="mini-chat-form">
        <textarea
          className="play-input"
          placeholder="Напишите вопрос…"
          value={input}
          maxLength={4000}
          onChange={(event) => setInput(event.target.value)}
        />
        <div className="mini-chat-actions">
          <button type="button" onClick={() => void clear()} className="play-btn" disabled={busy || messages.length === 0}>Очистить</button>
          <button type="submit" className="play-btn play-btn--primary" disabled={busy || !input.trim() || left <= 0}>
            {busy ? "Отправляем…" : "Спросить"}
          </button>
        </div>
      </form>
    </section>
  );
}
