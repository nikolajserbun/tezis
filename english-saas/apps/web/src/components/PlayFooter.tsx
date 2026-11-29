import { Mascot } from "./Mascot";

export function PlayFooter() {
  return (
    <footer className="play-footer wrap">
      <span className="play-logo"><Mascot className="play-logo-mascot" /> Реплика</span>
      <span>Маленькие шаги каждый день.</span>
      <nav className="play-nav-links" aria-label="Ссылки внизу страницы">
        <a href="/app">Кабинет</a>
        <a href="/app/billing">Тарифы</a>
      </nav>
    </footer>
  );
}
