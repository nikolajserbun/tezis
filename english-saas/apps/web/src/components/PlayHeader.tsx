import { Mascot } from "./Mascot";

type LinkItem = { href: string; label: string };

export function PlayHeader({
  links = [],
  actions,
}: {
  links?: LinkItem[];
  actions?: React.ReactNode;
}) {
  return (
    <header className="play-nav wrap">
      <a href="/" className="play-logo" aria-label="Реплика — на главную">
        <span className="play-logo-mark"><Mascot className="play-logo-mascot" /></span>
        Реплика
      </a>
      {links.length > 0 && (
        <nav className="play-nav-links" aria-label="Разделы">
          {links.map((link) => <a key={link.href} href={link.href}>{link.label}</a>)}
        </nav>
      )}
      <div className="play-nav-actions">{actions}</div>
    </header>
  );
}
