import { loginAction } from "@/lib/actions";
import { safeNext } from "@/lib/safe-next";
import { Mascot } from "@/components/Mascot";
import { PlayHeader } from "@/components/PlayHeader";
import { PlayFooter } from "@/components/PlayFooter";
import { TelegramLoginButton } from "@/components/TelegramLoginButton";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const sp = await searchParams;
  const next = safeNext(sp.next, "/app");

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
            <p className="play-art-label">Войдите через Telegram или по email.</p>
            <TelegramLoginButton next={next} label="Быстрый вход через Telegram" />
            <div className="play-art-label">или по email</div>
            <form action={async (formData) => { "use server"; await loginAction(null, formData); }} className="play-form">
              <input type="hidden" name="next" value={next} />
              <label className="play-field">Email<input name="email" type="email" required className="play-input" /></label>
              <label className="play-field">Пароль<input name="password" type="password" required className="play-input" /></label>
              <button type="submit" className="play-btn play-btn--primary">Войти</button>
            </form>
            <p className="play-art-label">Нет аккаунта? <a href="/register" className="play-link">Зарегистрироваться</a></p>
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
