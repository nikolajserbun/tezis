import { useEffect, useState } from "react";
import type { AdminOverviewDto } from "@english-saas/shared";
import { api, getErrorMessage } from "../../lib/api";
import { formatMoney, formatNumber } from "../../lib/format";
import { navigate } from "../../lib/navigation";
import { Card, DataState, PageHeader } from "../../components/ui";

type Metric = {
  key: keyof AdminOverviewDto;
  label: string;
  hint: string;
  path?: string;
  format: (value: number) => string;
};

const METRICS: Metric[] = [
  { key: "users", label: "Пользователи", hint: "Всего в базе", path: "/admin/users", format: formatNumber },
  {
    key: "activeSubscriptions",
    label: "Активные подписки",
    hint: "Сейчас действуют",
    path: "/admin/subscriptions",
    format: formatNumber,
  },
  {
    key: "revenue30dMinor",
    label: "Выручка за 30 дней",
    hint: "До вычета расходов",
    path: "/admin/finance",
    format: (value) => formatMoney(value),
  },
  {
    key: "expenses30dMinor",
    label: "Расходы за 30 дней",
    hint: "Учтено в системе",
    path: "/admin/expenses",
    format: (value) => formatMoney(value),
  },
  { key: "lessonsCompleted", label: "Уроков пройдено", hint: "Все время", format: formatNumber },
  { key: "aiNeurons30d", label: "Нейронов за 30 дней", hint: "Расход ИИ", format: formatNumber },
];

export function Overview() {
  const [data, setData] = useState<AdminOverviewDto | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    void api.admin
      .overview()
      .then((result) => {
        if (!cancelled) setData(result);
      })
      .catch((reason: unknown) => {
        if (!cancelled) setError(getErrorMessage(reason));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [tick]);

  return (
    <>
      <PageHeader
        title="Обзор"
        description="Ключевые показатели продукта за последние 30 дней"
        actions={
          <button type="button" className="adm-btn adm-btn-ghost" onClick={() => setTick((value) => value + 1)}>
            Обновить
          </button>
        }
      />
      <DataState
        loading={loading}
        error={error}
        isEmpty={!data}
        emptyText="Сводка пока недоступна"
        onRetry={() => setTick((value) => value + 1)}
      >
        {data ? (
          <>
            <div className="adm-metric-grid">
              {METRICS.map((metric) => (
                <button
                  type="button"
                  key={metric.key}
                  className="adm-metric"
                  onClick={() => metric.path && navigate(metric.path)}
                >
                  <span className="adm-metric-label">{metric.label}</span>
                  <strong>{metric.format(data[metric.key] ?? 0)}</strong>
                  <span className="adm-metric-hint">{metric.hint}</span>
                </button>
              ))}
            </div>
            <Card title="Быстрые действия" description="Частые задачи администрирования">
              <div className="adm-quick-links">
                <button type="button" className="adm-quick-link" onClick={() => navigate("/admin/promos")}>
                  <span>✦</span> Создать промокод
                </button>
                <button type="button" className="adm-quick-link" onClick={() => navigate("/admin/content")}>
                  <span>▦</span> Добавить урок
                </button>
                <button type="button" className="adm-quick-link" onClick={() => navigate("/admin/expenses")}>
                  <span>↓</span> Учесть расход
                </button>
                <button type="button" className="adm-quick-link" onClick={() => navigate("/admin/audit")}>
                  <span>≡</span> Посмотреть журнал
                </button>
              </div>
            </Card>
          </>
        ) : null}
      </DataState>
    </>
  );
}
