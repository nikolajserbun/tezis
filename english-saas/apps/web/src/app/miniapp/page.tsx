import { MiniAppClient } from "./miniapp-client";

export default function MiniAppPage() {
  return (
    <main className="play-mini-page">
      <div className="mini-stage-bg mini-stage-bg--play" aria-hidden="true">
        <span />
        <span />
      </div>
      <div className="play-mini-shell">
        <MiniAppClient />
      </div>
    </main>
  );
}
