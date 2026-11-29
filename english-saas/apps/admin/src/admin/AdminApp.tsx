import { useEffect, useState } from "react";
import type { AdminLoginResponse } from "@english-saas/shared";
import { api, ApiError, getErrorMessage, getTokenExpiresAt } from "../lib/api";
import { SECTIONS, navigate, sectionFromPath, usePathname, type SectionKey } from "../lib/navigation";
import { formatDateTime } from "../lib/format";
import { Overview } from "./sections/Overview";
import { Users } from "./sections/Users";
import { Promos } from "./sections/Promos";
import { Plans } from "./sections/Plans";
import { Subscriptions } from "./sections/Subscriptions";
import { Finance } from "./sections/Finance";
import { Expenses } from "./sections/Expenses";
import { Audit } from "./sections/Audit";
import { Content } from "./sections/Content";
import { Settings } from "./sections/Settings";

function renderSection(section: SectionKey) {
  switch (section) {
    case "overview":
      return <Overview />;
    case "users":
      return <Users />;
    case "promos":
      return <Promos />;
    case "plans":
      return <Plans />;
    case "subscriptions":
      return <Subscriptions />;
    case "finance":
      return <Finance />;
    case "expenses":
      return <Expenses />;
    case "audit":
      return <Audit />;
    case "content":
      return <Content />;
    case "settings":
      return <Settings />;
  }
}

export function AdminApp({
  user,
  onLogout,
}: {
  user: AdminLoginResponse["user"] | null;
  onLogout: () => void;
}) {
  const pathname = usePathname();
  const section = sectionFromPath(pathname);
  const [me, setMe] = useState<AdminLoginResponse["user"] | null>(user);
  const [meError, setMeError] = useState("");

  useEffect(() => {
    let cancelled = false;
    void api.auth
      .me()
      .then((data) => {
        if (!cancelled) setMe(data);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        if (error instanceof ApiError && error.status === 401) {
          onLogout();
          navigate("/login", true);
          return;
        }
        setMeError(getErrorMessage(error));
      });
    return () => {
      cancelled = true;
    };
  }, [onLogout]);

  const current = SECTIONS.find((item) => item.key === section) ?? SECTIONS[0];
  const displayName = me?.name || user?.name || "Администратор";
  const initials = displayName.slice(0, 1).toUpperCase();
  const expiresAt = getTokenExpiresAt();

  const logout = () => {
    api.auth.clear();
    onLogout();
    navigate("/login", true);
  };

  return (
    <div className="adm-app">
      <aside className="adm-sidebar">
        <div className="adm-brand">
          <span className="adm-brand-mark">Р</span>
          <div>
            <strong>Реплика</strong>
            <span>админ-панель</span>
          </div>
        </div>
        <nav className="adm-nav" aria-label="Разделы">
          {SECTIONS.map((item) => (
            <a
              key={item.key}
              href={item.path}
              className={`adm-nav-link ${item.key === section ? "adm-nav-link-active" : ""}`}
              onClick={(event) => {
                event.preventDefault();
                navigate(item.path);
              }}
            >
              <span className="adm-nav-icon" aria-hidden="true">
                {item.icon}
              </span>
              <span>{item.label}</span>
            </a>
          ))}
        </nav>
        <div className="adm-sidebar-foot">
          <span>Доступ только по ссылке из Telegram-бота</span>
        </div>
      </aside>

      <div className="adm-main">
        <header className="adm-topbar">
          <div className="adm-topbar-section">{current.label}</div>
          <div className="adm-topbar-user">
            <div className="adm-user-meta">
              <strong>{displayName}</strong>
              <span>{me?.role || user?.role || "ADMIN"}</span>
            </div>
            <span className="adm-avatar">{initials}</span>
            <button type="button" className="adm-btn adm-btn-ghost adm-btn-sm" onClick={logout}>
              Выйти
            </button>
          </div>
        </header>
        {meError ? <div className="adm-topbar-warning">Не удалось загрузить профиль: {meError}</div> : null}
        {expiresAt ? (
          <div className="adm-topbar-hint">Токен доступа действует до {formatDateTime(expiresAt)}</div>
        ) : null}
        <main className="adm-content" key={section}>
          {renderSection(section)}
        </main>
      </div>
    </div>
  );
}
