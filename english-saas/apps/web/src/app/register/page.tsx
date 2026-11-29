import { redirect } from "next/navigation";
import { getCurrentUser, requireAdminRole } from "@/lib/auth";
import { safeNext } from "@/lib/safe-next";
import { Mascot } from "@/components/Mascot";
import { PlayHeader } from "@/components/PlayHeader";
import { PlayFooter } from "@/components/PlayFooter";
import { TelegramLoginButton } from "@/components/TelegramLoginButton";

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const sp = await searchParams;
  const next = safeNext(sp.next, "/app");
  const bot = process.env.TELEGRAM_BOT_USERNAME?.replace(/^@/, "") ?? "";

  const current = await getCurrentUser();
  if (current) {
    redirect(safeNext(sp.next, requireAdminRole(current.role) ? "/admin" : "/app") as any);
  }

  return (
    <main className="play" id="top">
      <PlayHeader actions={<a href="/login" className="play-nav-cta">Войти</a>} />
      <section className="play-section wrap">
        <div className="play-lesson">
          <div className="play-plan">
            <div className="app-play-hello">
              <div><span>Начнём?</span><h1>Регистрация</h1></div>
              <Mascot mood="cheer" className="app-play-hello-mascot" />
            </div>
            <p className="play-art-label">Аккаунт создаётся автоматически при первом входе через Telegram.</p>
            <TelegramLoginButton next={next} label="Зарегистрироваться через Telegram" />
            {bot && (
              <p className="play-art-label">
                Или откройте <a href={`https://t.me/${bot}`} className="play-link" target="_blank" rel="noreferrer">бота</a>, нажмите /start и войдите в Mini App.
              </p>
            )}
            <p className="play-form-note">Email и пароль больше не нужны — вход привязан к вашему Telegram.</p>
            <p className="play-art-label">Уже есть аккаунт? <a href="/login" className="play-link">Войти</a></p>
          </div>
          <div className="play-lesson-side">
            <Mascot mood="happy" className="play-lesson-mascot" />
            <h3>Первый шаг — просто</h3>
            <p>Один вход через Telegram, короткий онбординг — и можно начинать уроки.</p>
          </div>
        </div>
      </section>
      <PlayFooter />
    </main>
  );
}
