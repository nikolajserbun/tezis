import { useEffect, useState } from "react";

export type SectionKey =
  | "overview"
  | "users"
  | "promos"
  | "plans"
  | "subscriptions"
  | "finance"
  | "expenses"
  | "audit"
  | "content"
  | "settings";

export const SECTIONS: Array<{ key: SectionKey; path: string; label: string; icon: string }> = [
  { key: "overview", path: "/admin", label: "Обзор", icon: "◈" },
  { key: "users", path: "/admin/users", label: "Пользователи", icon: "♙" },
  { key: "promos", path: "/admin/promos", label: "Промокоды", icon: "✦" },
  { key: "plans", path: "/admin/plans", label: "Тарифы", icon: "▤" },
  { key: "subscriptions", path: "/admin/subscriptions", label: "Подписки", icon: "↻" },
  { key: "finance", path: "/admin/finance", label: "Финансы", icon: "₽" },
  { key: "expenses", path: "/admin/expenses", label: "Расходы", icon: "↓" },
  { key: "audit", path: "/admin/audit", label: "Журнал изменений", icon: "≡" },
  { key: "content", path: "/admin/content", label: "Контент", icon: "▦" },
  { key: "settings", path: "/admin/settings", label: "Настройки", icon: "⚙" },
];

export function pathFor(section: SectionKey): string {
  return SECTIONS.find((item) => item.key === section)?.path ?? "/admin";
}

export function sectionFromPath(pathname: string): SectionKey {
  const normalized = pathname.replace(/\/+$/, "") || "/";
  const found = SECTIONS.find((item) => item.path === normalized);
  return found?.key ?? "overview";
}

export function isKnownPath(pathname: string): boolean {
  const normalized = pathname.replace(/\/+$/, "") || "/";
  return normalized === "/login" || SECTIONS.some((item) => item.path === normalized);
}

export function navigate(to: string, replace = false): void {
  if (replace) window.history.replaceState({}, "", to);
  else window.history.pushState({}, "", to);
  window.dispatchEvent(new PopStateEvent("popstate"));
}

export function usePathname(): string {
  const [pathname, setPathname] = useState(() => window.location.pathname);
  useEffect(() => {
    const sync = () => setPathname(window.location.pathname);
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, []);
  return pathname;
}
