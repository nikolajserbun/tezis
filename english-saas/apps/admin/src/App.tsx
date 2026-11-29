import { useCallback, useEffect, useRef, useState } from "react";
import type { AdminLoginResponse } from "@english-saas/shared";
import { api, ApiError, getAccessToken, getErrorMessage } from "./lib/api";
import { isKnownPath, navigate, usePathname } from "./lib/navigation";
import { AdminApp } from "./admin/AdminApp";
import { Card, ErrorLine, PageHeader } from "./components/ui";
import { useToast } from "./components/ToastHost";

function tokenFromLocation(): string {
  return new URLSearchParams(window.location.search).get("token")?.trim() ?? "";
}

function loginError(error: unknown): string {
  const raw = getErrorMessage(error);
  const status = error instanceof ApiError ? error.status : 0;
  if (status === 403) return `Доступ запрещён: у этого аккаунта нет прав администратора. ${raw}`;
  if (status === 409) return `Ссылка уже использована. Запросите новую в Telegram-боте. ${raw}`;
  if (status === 401 || status === 404 || status === 400) {
    return `Ссылка недействительна или устарела. Запросите новую в Telegram-боте. ${raw}`;
  }
  return `Не удалось войти. ${raw}`;
}

function LoginPage({ onLoggedIn }: { onLoggedIn: (user: AdminLoginResponse["user"]) => void }) {
  const token = tokenFromLocation();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(Boolean(token));
  const startedFor = useRef("");
  const { showToast } = useToast();

  useEffect(() => {
    if (!token || startedFor.current === token) return;
    startedFor.current = token;
    setBusy(true);
    setError("");
    void api.auth
      .loginWithToken(token)
      .then((response) => {
        showToast("Вход выполнен", "success");
        onLoggedIn(response.user);
        navigate("/admin/users", true);
      })
      .catch(async (reason: unknown) => {
        const alreadyUsed =
          reason instanceof ApiError && (reason.status === 409 || reason.code === "LINK_USED");
        if (alreadyUsed && (await api.auth.restoreSession())) {
          try {
            const restoredUser = await api.auth.me();
            showToast("Вход выполнен", "success");
            onLoggedIn(restoredUser);
            navigate("/admin/users", true);
            return;
          } catch {
            // A stale session cannot help — fall through to the link error.
          }
        }
        window.history.replaceState({}, "", "/login");
        setError(loginError(reason));
      })
      .finally(() => setBusy(false));
  }, [token, onLoggedIn, showToast]);

  const checkSession = () => {
    void api.auth.restoreSession().then((ok) => {
      if (ok) navigate("/admin", true);
      else showToast("Нет активной сессии. Запросите новую ссылку в Telegram-боте", "error");
    });
  };

  return (
    <main className="adm-login-page">
      <div className="adm-login-card">
        <div className="adm-login-brand">
          <span className="adm-brand-mark">Р</span>
          <span>Реплика · Admin</span>
        </div>
        <PageHeader title="Вход в админ-панель" description="Доступ по одноразовой ссылке из Telegram-бота" />
        {error ? <ErrorLine message={error} /> : null}
        {token ? (
          <div className="adm-login-status">
            <span className={busy ? "adm-spinner" : "adm-state-mark"}>{busy ? "" : "!"}</span>
            <span>{busy ? "Проверяем ссылку и права доступа…" : "Не удалось войти по этой ссылке."}</span>
          </div>
        ) : (
          <Card title="Как получить доступ">
            <ol className="adm-login-steps">
              <li>Откройте Telegram-бота «Реплика».</li>
              <li>Запросите ссылку для админ-панели в меню бота.</li>
              <li>Перейдите по ссылке — вход выполнится автоматически.</li>
            </ol>
            <p className="adm-login-note">
              Парольного входа нет: ссылку выдаёт только бот. Если ссылка устарела или у аккаунта нет прав
              администратора, запросите новую.
            </p>
            <button type="button" className="adm-btn adm-btn-primary" onClick={checkSession}>
              У меня уже есть активная сессия
            </button>
          </Card>
        )}
      </div>
    </main>
  );
}

export default function App() {
  const pathname = usePathname();
  const [status, setStatus] = useState<"boot" | "ready" | "login">("boot");
  const [user, setUser] = useState<AdminLoginResponse["user"] | null>(null);

  useEffect(() => {
    if (!isKnownPath(pathname)) {
      navigate("/admin", true);
      return;
    }
    if (pathname === "/login") {
      setStatus("login");
      return;
    }
    if (getAccessToken()) {
      setStatus("ready");
      return;
    }
    let cancelled = false;
    setStatus("boot");
    void api.auth.restoreSession().then((ok) => {
      if (cancelled) return;
      if (ok) setStatus("ready");
      else navigate("/login", true);
    });
    return () => {
      cancelled = true;
    };
  }, [pathname]);

  const handleLoggedIn = useCallback((next: AdminLoginResponse["user"]) => {
    setUser(next);
    setStatus("ready");
  }, []);

  const handleLogout = useCallback(() => {
    api.auth.clear();
    setUser(null);
    setStatus("login");
  }, []);

  if (pathname === "/login") return <LoginPage onLoggedIn={handleLoggedIn} />;

  if (status !== "ready") {
    return (
      <div className="adm-boot">
        <span className="adm-spinner" aria-hidden="true" />
        <span>{status === "boot" ? "Восстанавливаем сессию…" : "Перенаправляем…"}</span>
      </div>
    );
  }

  return <AdminApp user={user} onLogout={handleLogout} />;
}
