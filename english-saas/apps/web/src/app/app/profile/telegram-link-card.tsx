"use client";

import { useState } from "react";

export function TelegramLinkCard({ linked }: { linked: boolean }) {
  const [loading, setLoading] = useState(false);
  const [link, setLink] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const generate = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/telegram/link", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Ошибка");
      setLink(data.deepLink ?? data.token);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Ошибка");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mt-6 rounded-2xl bg-white p-6 ring-1 ring-slate-200">
      <h2 className="font-semibold">Привязка Telegram</h2>
      <p className="mt-2 text-sm text-slate-600">
        {linked ? "Telegram уже привязан. Можно сгенерировать новую ссылку для перепривязки." : "Сгенерируйте одноразовую ссылку и откройте её в Telegram-боте. Ссылка действует 15 минут."}
      </p>
      <button onClick={generate} disabled={loading} className="mt-4 rounded-lg bg-brand-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">
        {loading ? "Генерация..." : "Сгенерировать ссылку"}
      </button>
      {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
      {link && (
        <div className="mt-4 rounded-xl bg-slate-50 p-4 text-sm">
          <div className="text-slate-500">Ссылка для бота:</div>
          <a href={link} className="break-all text-brand-700 underline" target="_blank" rel="noreferrer">{link}</a>
        </div>
      )}
    </div>
  );
}
