import { useEffect, type ReactNode } from "react";

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <header className="adm-page-head">
      <div>
        <h1>{title}</h1>
        {description ? <p>{description}</p> : null}
      </div>
      {actions ? <div className="adm-page-actions">{actions}</div> : null}
    </header>
  );
}

export function Card({
  title,
  description,
  actions,
  children,
  className = "",
}: {
  title?: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`adm-card ${className}`.trim()}>
      {title || actions ? (
        <div className="adm-card-head">
          <div>
            {title ? <h2>{title}</h2> : null}
            {description ? <p>{description}</p> : null}
          </div>
          {actions ? <div className="adm-card-actions">{actions}</div> : null}
        </div>
      ) : null}
      {children}
    </section>
  );
}

export function DataState({
  loading,
  error,
  isEmpty = false,
  emptyText = "Данных пока нет",
  onRetry,
  children,
}: {
  loading: boolean;
  error?: string | null;
  isEmpty?: boolean;
  emptyText?: string;
  onRetry?: () => void;
  children: ReactNode;
}) {
  if (loading) {
    return (
      <div className="adm-data-state">
        <span className="adm-spinner" aria-hidden="true" />
        <span>Загружаем данные…</span>
      </div>
    );
  }
  if (error) {
    return (
      <div className="adm-data-state adm-data-state-error">
        <span className="adm-state-mark">!</span>
        <span>{error}</span>
        {onRetry ? (
          <button type="button" className="adm-btn adm-btn-ghost" onClick={onRetry}>
            Повторить
          </button>
        ) : null}
      </div>
    );
  }
  if (isEmpty) {
    return (
      <div className="adm-data-state adm-data-state-empty">
        <span className="adm-state-mark">◇</span>
        <span>{emptyText}</span>
      </div>
    );
  }
  return <>{children}</>;
}

export function Pagination({
  offset,
  limit,
  total,
  onChange,
}: {
  offset: number;
  limit: number;
  total: number;
  onChange: (offset: number) => void;
}) {
  const page = Math.floor(offset / limit) + 1;
  const pages = Math.max(1, Math.ceil(total / limit));
  const from = total === 0 ? 0 : offset + 1;
  const to = Math.min(offset + limit, total);

  return (
    <div className="adm-pager">
      <span className="adm-pager-info">
        {from}–{to} из {total}
      </span>
      <div className="adm-pager-controls">
        <button type="button" className="adm-btn adm-btn-ghost adm-btn-sm" disabled={page <= 1} onClick={() => onChange(0)}>
          «
        </button>
        <button
          type="button"
          className="adm-btn adm-btn-ghost adm-btn-sm"
          disabled={page <= 1}
          onClick={() => onChange(Math.max(0, offset - limit))}
        >
          ‹
        </button>
        <span className="adm-pager-page">
          {page} / {pages}
        </span>
        <button
          type="button"
          className="adm-btn adm-btn-ghost adm-btn-sm"
          disabled={page >= pages}
          onClick={() => onChange(offset + limit)}
        >
          ›
        </button>
        <button
          type="button"
          className="adm-btn adm-btn-ghost adm-btn-sm"
          disabled={page >= pages}
          onClick={() => onChange((pages - 1) * limit)}
        >
          »
        </button>
      </div>
    </div>
  );
}

export function FilterTabs<T extends string>({
  items,
  value,
  onChange,
}: {
  items: Array<{ value: T; label: string; count?: number }>;
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div className="adm-tabs" role="tablist">
      {items.map((item) => (
        <button
          key={item.value}
          type="button"
          role="tab"
          aria-selected={item.value === value}
          className={`adm-tab ${item.value === value ? "adm-tab-active" : ""}`}
          onClick={() => onChange(item.value)}
        >
          {item.label}
          {item.count !== undefined ? <span className="adm-tab-count">{item.count}</span> : null}
        </button>
      ))}
    </div>
  );
}

export function Modal({
  open,
  title,
  onClose,
  children,
  footer,
  wide = false,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="adm-modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className={`adm-modal ${wide ? "adm-modal-wide" : ""}`} role="dialog" aria-modal="true" aria-label={title}>
        <div className="adm-modal-head">
          <h2>{title}</h2>
          <button type="button" className="adm-modal-close" onClick={onClose} aria-label="Закрыть">
            ×
          </button>
        </div>
        <div className="adm-modal-body">{children}</div>
        {footer ? <div className="adm-modal-foot">{footer}</div> : null}
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  title = "Подтвердите действие",
  message,
  confirmLabel = "Подтвердить",
  danger = true,
  busy = false,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title?: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Modal
      open={open}
      title={title}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="adm-btn adm-btn-ghost" onClick={onClose} disabled={busy}>
            Отмена
          </button>
          <button
            type="button"
            className={`adm-btn ${danger ? "adm-btn-danger" : "adm-btn-primary"}`}
            onClick={onConfirm}
            disabled={busy}
          >
            {busy ? "Выполняем…" : confirmLabel}
          </button>
        </>
      }
    >
      <p className="adm-confirm-text">{message}</p>
    </Modal>
  );
}

export function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <label className="adm-field">
      <span className="adm-field-label">{label}</span>
      {children}
      {hint ? <span className="adm-field-hint">{hint}</span> : null}
    </label>
  );
}

export function CheckboxField({
  label,
  checked,
  onChange,
  hint,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  hint?: string;
}) {
  return (
    <label className="adm-checkbox-field">
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      <span>
        {label}
        {hint ? <small>{hint}</small> : null}
      </span>
    </label>
  );
}

export type BadgeTone = "green" | "red" | "blue" | "amber" | "gray" | "violet";

export function Badge({ tone = "gray", children }: { tone?: BadgeTone; children: ReactNode }) {
  return <span className={`adm-badge adm-badge-${tone}`}>{children}</span>;
}

const STATUS_LABELS: Record<string, string> = {
  ACTIVE: "Активен",
  BLOCKED: "Заблокирован",
  CANCELED: "Отменена",
  CANCELLED: "Отменена",
  EXPIRED: "Истекла",
  TRIALING: "Пробная",
  FREE: "Бесплатный",
  START: "Старт",
  PRO: "Про",
  ADMIN: "Администратор",
  USER: "Пользователь",
  SUBSCRIPTION: "Подписка",
  NEURONS: "Нейроны",
};

const STATUS_TONES: Record<string, BadgeTone> = {
  ACTIVE: "green",
  BLOCKED: "red",
  CANCELED: "gray",
  CANCELLED: "gray",
  EXPIRED: "amber",
  TRIALING: "blue",
  FREE: "gray",
  START: "violet",
  PRO: "violet",
  ADMIN: "violet",
  SUBSCRIPTION: "blue",
  NEURONS: "amber",
};

export function StatusBadge({ status }: { status: string | null | undefined }) {
  if (!status) return <span className="adm-muted">—</span>;
  return <Badge tone={STATUS_TONES[status] ?? "gray"}>{STATUS_LABELS[status] ?? status}</Badge>;
}

export function Table({ children }: { children: ReactNode }) {
  return (
    <div className="adm-table-wrap">
      <table className="adm-table">{children}</table>
    </div>
  );
}

export function ErrorLine({ message }: { message: string }) {
  return <div className="adm-error-line">! {message}</div>;
}
