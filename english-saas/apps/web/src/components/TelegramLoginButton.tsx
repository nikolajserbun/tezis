import Script from "next/script";

export function TelegramLoginButton({
  next = "/app",
  label = "Войти через Telegram",
}: {
  next?: string;
  label?: string;
}) {
  const bot = process.env.TELEGRAM_BOT_USERNAME?.replace(/^@/, "");
  if (!bot) {
    return <div className="play-form-note">Вход через Telegram пока не настроен.</div>;
  }

  const base = process.env.WEB_URL?.replace(/\/$/, "") ?? "";
  const authUrl = `${base}/api/telegram/widget?next=${encodeURIComponent(next)}`;

  return (
    <div className="telegram-login-wrap">
      <span className="play-art-label">{label}</span>
      <Script
        src="https://telegram.org/js/telegram-widget.js?22"
        strategy="afterInteractive"
        data-telegram-login={bot}
        data-size="large"
        data-auth-url={authUrl}
      />
    </div>
  );
}
