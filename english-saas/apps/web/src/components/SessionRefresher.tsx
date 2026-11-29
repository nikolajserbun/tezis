"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

const LAST_REFRESH_KEY = "es_last_refresh";
const REFRESH_BEFORE_MS = 11 * 60 * 60 * 1000;

/**
 * Silently rotates the refresh cookie once per session window, then asks the
 * server for fresh HTML. Works like Tezis' transparent 401 refresh, but keeps
 * the access token in an HttpOnly cookie so it is never exposed to JS.
 */
export function SessionRefresher() {
  const router = useRouter();

  useEffect(() => {
    const last = Number(window.sessionStorage.getItem(LAST_REFRESH_KEY) ?? 0);
    if (Date.now() - last < REFRESH_BEFORE_MS) return;

    void fetch("/api/auth/refresh", { method: "POST" })
      .then((res) => {
        if (!res.ok) return;
        window.sessionStorage.setItem(LAST_REFRESH_KEY, String(Date.now()));
        router.refresh();
      })
      .catch(() => undefined);
  }, [router]);

  return null;
}
