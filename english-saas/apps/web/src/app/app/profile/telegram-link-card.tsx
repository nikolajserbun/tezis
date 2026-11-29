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
    <div className="play-lesson-side">
      <h3>Привязка Telegram</h3>
      <p>
        {linked ? "Telegram уже привязан. Можно сгенерировать новую ссылку для перепривязки." : "Сгенерируйте одноразовую ссылку и откройте её в Telegram-боте. Ссылка действует 15 минут."}
      </p>
      <button type="button" onClick={generate} disabled={loading} className="play-btn play-btn--primary">
        {loading ? "Генерация..." : "Сгенерировать ссылку"}
      </button>
      {error && <div className="play-form-error">{error}</div>}
      {link && (
        <div className="play-form-note">
          <div>Ссылка для бота:</div>
          <a href={link} className="play-link" target="_blank" rel="noreferrer">{link}</a>
        </div>
      )}
    </div>
  );
}
