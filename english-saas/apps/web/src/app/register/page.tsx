import { redirect } from "next/navigation";
import { Mascot } from "@/components/Mascot";
import { PlayHeader } from "@/components/PlayHeader";
import { PlayFooter } from "@/components/PlayFooter";

export default function RegisterPage() {
  const bot = process.env.TELEGRAM_BOT_USERNAME?.replace(/^@/, "") ?? "";
  const botUrl = bot ? `https://t.me/${bot}?start=menu` : "";

  if (botUrl) redirect(botUrl as any);

  return (
    <main className="play" id="top">
      <PlayHeader />
      <section className="play-section wrap">
        <div className="play-lesson">
          <div className="play-plan">
            <div className="app-play-hello">
              <div><span>Реплика</span><h1>Регистрация</h1></div>
              <Mascot mood="cheer" className="app-play-hello-mascot" />
            </div>
            <p className="play-art-label">Бот не настроен. Обратитесь в поддержку.</p>
          </div>
          <div className="play-lesson-side">
            <Mascot mood="happy" className="play-lesson-mascot" />
            <h3>Первый шаг — просто</h3>
            <p>Откройте бота, нажмите /start и выберите действие в меню.</p>
          </div>
        </div>
      </section>
      <PlayFooter />
    </main>
  );
}
