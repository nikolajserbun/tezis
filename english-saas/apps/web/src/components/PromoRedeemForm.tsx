"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

type State = "idle" | "busy" | "success" | "error";

/** Public promo-code activation for signed-in web and Mini App users. */
export function PromoRedeemForm({ label = "Активировать промокод" }: { label?: string }) {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [state, setState] = useState<State>("idle");
  const [message, setMessage] = useState("");

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const normalized = code.trim().toUpperCase();
    if (!normalized || state === "busy") return;

    setState("busy");
    setMessage("");
    try {
      const response = await fetch("/api/promos/redeem", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: normalized }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error ?? "Не удалось активировать промокод");
      setCode("");
      setState("success");
      setMessage(data.message ?? "Промокод активирован");
      router.refresh();
    } catch (error) {
      setState("error");
      setMessage(error instanceof Error ? error.message : "Не удалось активировать промокод");
    }
  };

  return (
    <form className="play-form promo-form" onSubmit={(event) => void submit(event)}>
      <label className="play-art-label" htmlFor="promo-code">Промокод</label>
      <div className="promo-form-row">
        <input
          id="promo-code"
          className="play-input"
          placeholder="Например, WELCOME"
          value={code}
          maxLength={32}
          autoComplete="off"
          onChange={(event) => {
            setCode(event.target.value);
            if (state !== "idle") {
              setState("idle");
              setMessage("");
            }
          }}
        />
        <button type="submit" className="play-btn play-btn--primary" disabled={state === "busy" || !code.trim()}>
          {state === "busy" ? "Проверяем…" : label}
        </button>
      </div>
      {message ? (
        <div className={state === "error" ? "play-form-error" : "play-form-note"} role="status">
          {message}
        </div>
      ) : null}
    </form>
  );
}
