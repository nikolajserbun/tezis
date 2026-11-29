import { registerAction } from "@/lib/actions";
import { safeNext } from "@/lib/safe-next";
import { Mascot } from "@/components/Mascot";
import { PlayHeader } from "@/components/PlayHeader";
import { PlayFooter } from "@/components/PlayFooter";
import { TelegramLoginButton } from "@/components/TelegramLoginButton";

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const sp = await searchParams;
  const next = safeNext(sp.next, "/app");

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
            <p className="play-art-label">Создайте аккаунт через Telegram или по email.</p>
            <TelegramLoginButton next={next} label="Регистрация через Telegram" />
            <div className="play-art-label">или по email</div>
            <form action={async (formData) => { "use server"; await registerAction(null, formData); }} className="play-form">
              <input type="hidden" name="next" value={next} />
              <label className="play-field">Имя<input name="name" required className="play-input" /></label>
              <label className="play-field">Email<input name="email" type="email" required className="play-input" /></label>
              <label className="play-field">Пароль<input name="password" type="password" minLength={8} required className="play-input" /></label>
              <button type="submit" className="play-btn play-btn--primary">Создать аккаунт</button>
            </form>
            <p className="play-art-label">Уже есть аккаунт? <a href="/login" className="play-link">Войти</a></p>
          </div>
          <div className="play-lesson-side">
            <Mascot mood="happy" className="play-lesson-mascot" />
            <h3>Первый шаг — просто</h3>
            <p>Имя, почта и пароль. Дальше — короткие уроки и живые фразы.</p>
          </div>
        </div>
      </section>
      <PlayFooter />
    </main>
  );
}
