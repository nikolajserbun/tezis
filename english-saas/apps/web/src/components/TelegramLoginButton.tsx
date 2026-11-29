import { TelegramLoginWidget } from "./TelegramLoginWidget";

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

  return <TelegramLoginWidget bot={bot} authUrl={authUrl} label={label} />;
}
