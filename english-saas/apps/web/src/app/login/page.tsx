import { redirect } from "next/navigation";
import { getCurrentUser, requireAdminRole } from "@/lib/auth";
import { safeNext } from "@/lib/safe-next";
import { Mascot } from "@/components/Mascot";
import { PlayHeader } from "@/components/PlayHeader";
import { PlayFooter } from "@/components/PlayFooter";
import { TelegramLoginButton } from "@/components/TelegramLoginButton";
import { AdminLinkLogin } from "@/components/AdminLinkLogin";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; token?: string }> }) {
  const sp = await searchParams;
  const next = safeNext(sp.next, "/app");
  const token = sp.token ?? "";
  const bot = process.env.TELEGRAM_BOT_USERNAME?.replace(/^@/, "") ?? "";

  // A valid refresh cookie can restore the session after the access cookie
  // expires; SessionRefresher triggers router.refresh(), which lands here.
  const current = token ? null : await getCurrentUser();
  if (current) {
    redirect(safeNext(sp.next, requireAdminRole(current.role) ? "/admin" : "/app") as any);
  }

  return (
    <main className="play" id="top">
      <PlayHeader actions={<a href="/register" className="play-nav-cta">Регистрация</a>} />
      <section className="play-section wrap">
        <div className="play-lesson">
          <div className="play-plan">
            <div className="app-play-hello">
              <div><span>С возвращением</span><h1>Вход</h1></div>
              <Mascot mood="cheer" className="app-play-hello-mascot" />
            </div>

            {token ? (
              <AdminLinkLogin token={token} />
            ) : (
              <>
                <p className="play-art-label">Вход через Telegram — пароль не нужен.</p>
                <TelegramLoginButton next={next} label="Быстрый вход через Telegram" />
                {bot && (
                  <p className="play-art-label">
                    Или <a href={`https://t.me/${bot}`} className="play-link" target="_blank" rel="noreferrer">откройте бота</a> и нажмите /start.
                  </p>
                )}
                {next.startsWith("/admin") && (
                  <p className="play-form-note">Для входа в админку отправьте боту команду /login — он пришлёт ссылку.</p>
                )}
              </>
            )}
          </div>
          <div className="play-lesson-side">
            <Mascot mood="happy" className="play-lesson-mascot" />
            <h3>Пять минут в день</h3>
            <p>Короткие уроки, понятные вопросы и маленькая победа после каждого ответа.</p>
          </div>
        </div>
      </section>
      <PlayFooter />
    </main>
  );
}
