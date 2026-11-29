"use client";

import { useEffect, useRef } from "react";

export function TelegramLoginWidget({
  bot,
  authUrl,
  label,
}: {
  bot: string;
  authUrl: string;
  label: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const script = document.createElement("script");
    script.async = true;
    script.src = "https://telegram.org/js/telegram-widget.js?22";
    script.dataset.telegramLogin = bot;
    script.dataset.size = "large";
    script.dataset.authUrl = authUrl;
    container.appendChild(script);

    return () => {
      script.remove();
      container.querySelector("iframe")?.remove();
    };
  }, [bot, authUrl]);

  return (
    <div className="telegram-login-wrap" ref={containerRef}>
      <span className="play-art-label">{label}</span>
    </div>
  );
}
