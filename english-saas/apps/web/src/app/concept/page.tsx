const options = [
  {
    href: "/concept/motion",
    miniHref: "/concept/motion/miniapp",
    tone: "motion",
    num: "01",
    title: "Motion",
    text: "Кинетика, тёмная сцена, живая фраза. Взрослее и собраннее.",
  },
  {
    href: "/concept/play",
    miniHref: "/concept/play/miniapp",
    tone: "play",
    num: "02",
    title: "Игра",
    text: "Солнечный интерфейс, персонаж, серия и XP. Легко и затягивает.",
  },
] as const;

export default function ConceptIndex() {
  return (
    <main className="concept-index">
      <div className="concept-index-glow" />
      <header className="concept-index-head">
        <span className="concept-index-mark">Фраза</span>
        <span className="concept-index-kicker">Два направления · один продукт</span>
      </header>
      <h1 className="concept-index-title">Выберите характер продукта</h1>
      <p className="concept-index-subtitle">
        Два рабочих прототипа: сайт и Mini App в каждом. Откройте, потрогайте кнопки, определитесь с ощущением.
      </p>
      <div className="concept-index-grid">
        {options.map((option) => (
          <article key={option.href} className={`concept-index-card concept-index-card--${option.tone}`}>
            <span className="concept-index-card-num">{option.num}</span>
            <h2 className="concept-index-card-title">{option.title}</h2>
            <p className="concept-index-card-text">{option.text}</p>
            <div className="concept-index-card-actions">
              <a href={option.href} className="concept-index-card-cta">
                Смотреть сайт →
              </a>
              <a href={option.miniHref} className="concept-index-card-mini">
                Только Mini App ↗
              </a>
            </div>
          </article>
        ))}
      </div>
    </main>
  );
}
