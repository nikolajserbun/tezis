import { redirect } from "next/navigation";
import { getCurrentUser, requireAdminRole } from "@/lib/auth";
import { safeNext } from "@/lib/safe-next";
import { Mascot } from "@/components/Mascot";
import { PlayHeader } from "@/components/PlayHeader";
import { PlayFooter } from "@/components/PlayFooter";
import { AdminLinkLogin } from "@/components/AdminLinkLogin";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; token?: string }> }) {
  const sp = await searchParams;
  const token = sp.token ?? "";
  const bot = process.env.TELEGRAM_BOT_USERNAME?.replace(/^@/, "") ?? "";
  const botUrl = bot ? `https://t.me/${bot}?start=menu` : "";

  const current = token ? null : await getCurrentUser();
  if (current) {
    redirect(safeNext(sp.next, requireAdminRole(current.role) ? "/admin" : "/app") as any);
  }

  // Only the bot-issued admin link is still handled here. Regular users enter
  // through the bot menu and Mini App, not through a web login form.
  if (!token && botUrl) redirect(botUrl as any);

  return (
    <main className="play" id="top">
      <PlayHeader />
      <section className="play-section wrap">
        <div className="play-lesson">
          <div className="play-plan">
            <div className="app-play-hello">
              <div><span>Реплика</span><h1>Вход</h1></div>
              <Mascot mood="cheer" className="app-play-hello-mascot" />
            </div>

            {token ? (
              <AdminLinkLogin token={token} />
            ) : (
              <p className="play-art-label">
                {botUrl ? (
                  <>Откройте <a href={botUrl} className="play-link" target="_blank" rel="noreferrer">бота</a> и нажмите /start.</>
                ) : (
                  "Бот не настроен. Обратитесь в поддержку."
                )}
              </p>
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
