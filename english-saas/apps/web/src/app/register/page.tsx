import { redirect } from "next/navigation";
import { Mascot } from "@/components/Mascot";
import { PlayHeader } from "@/components/PlayHeader";
import { PlayFooter } from "@/components/PlayFooter";

export default function RegisterPage() {
  const bot = process.env.TELEGRAM_BOT_USERNAME?.replace(/^@/, "") ?? "";

  if (bot) redirect(`https://t.me/${bot}?start=menu`);

  return (
    <main className="play" id="top">
      <PlayHeader />
      <section className="play-section wrap">
        <div className="play-lesson">
          <div className="play-plan">
            <meta httpEquiv="refresh" content="3;url=/miniapp" />
            <div className="app-play-hello">
              <div><span>Реплика</span><h1>Регистрация</h1></div>
              <Mascot mood="cheer" className="app-play-hello-mascot" />
            </div>
            <p className="play-art-label">
              Открываем Mini App. Если переход не состоится, нажмите кнопку ниже.
            </p>
            <a href="/miniapp" className="play-btn play-btn--primary">Открыть Mini App</a>
          </div>
          <div className="play-lesson-side">
            <Mascot mood="happy" className="play-lesson-mascot" />
            <h3>Первый шаг — просто</h3>
            <p>Откройте Mini App и продолжайте обучение с первого урока A.</p>
          </div>
        </div>
      </section>
      <PlayFooter />
    </main>
  );
}
