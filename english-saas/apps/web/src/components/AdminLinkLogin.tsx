"use client";

import { useEffect, useRef, useState } from "react";

export function AdminLinkLogin({ token }: { token: string }) {
  const [error, setError] = useState("");
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    void fetch("/api/auth/login-link", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ token }),
    })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || "Не удалось войти");
        window.location.replace(data.redirect ?? "/admin");
      })
      .catch((e) => setError(e instanceof Error ? e.message : "Не удалось войти"));
  }, [token]);

  return (
    <div className="play-form-note">
      {error ? `Ошибка входа: ${error}` : "Входим в админ-панель по ссылке из бота…"}
    </div>
  );
}
