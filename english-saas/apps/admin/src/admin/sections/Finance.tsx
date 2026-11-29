import { useEffect, useState } from "react";
import type { AdminFinanceDto } from "@english-saas/shared";
import { api, getErrorMessage } from "../../lib/api";
import { formatDate, formatDateTime, formatMoney, formatNumber } from "../../lib/format";
import { Card, DataState, ErrorLine, FilterTabs, PageHeader, Table } from "../../components/ui";

type Days = "7" | "30" | "90";

export function Finance() {
  const [days, setDays] = useState<Days>("30");
  const [data, setData] = useState<AdminFinanceDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    void api.admin
      .finance(Number(days))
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
  }, [days, tick]);

  const reload = () => setTick((value) => value + 1);
  const byDay = data?.byDay ?? [];
  const byPlan = data?.byPlan ?? [];
  const maxRevenue = Math.max(1, ...byDay.map((row) => row.revenueMinor ?? 0));

  return (
    <>
      <PageHeader
        title="Финансы"
        description="Выручка, возвраты, расходы и стоимость ИИ"
        actions={
          <button type="button" className="adm-btn adm-btn-ghost" onClick={reload}>
            Обновить
          </button>
        }
      />
      <FilterTabs<Days>
        value={days}
        onChange={setDays}
        items={[
          { value: "7", label: "7 дней" },
          { value: "30", label: "30 дней" },
          { value: "90", label: "90 дней" },
        ]}
      />
      {error ? <ErrorLine message={error} /> : null}
      <DataState
        loading={loading}
        error={error}
        isEmpty={!data}
        emptyText="Финансовых данных пока нет"
        onRetry={reload}
      >
        {data ? (
          <>
            <div className="adm-metric-grid">
              <div className="adm-metric">
                <span className="adm-metric-label">Выручка</span>
                <strong>{formatMoney(data.revenueMinor)}</strong>
                <span className="adm-metric-hint">за {data.days ?? Number(days)} дней</span>
              </div>
              <div className="adm-metric">
                <span className="adm-metric-label">Возвраты</span>
                <strong>{formatMoney(data.refundsMinor)}</strong>
                <span className="adm-metric-hint">за период</span>
              </div>
              <div className="adm-metric">
                <span className="adm-metric-label">Расходы</span>
                <strong>{formatMoney(data.expensesMinor)}</strong>
                <span className="adm-metric-hint">учтённые расходы</span>
              </div>
              <div className="adm-metric">
                <span className="adm-metric-label">Стоимость ИИ</span>
                <strong>{formatMoney(data.aiCostMinor)}</strong>
                <span className="adm-metric-hint">нейросети</span>
              </div>
              <div className="adm-metric adm-metric-accent">
                <span className="adm-metric-label">Прибыль</span>
                <strong>{formatMoney(data.profitMinor)}</strong>
                <span className="adm-metric-hint">выручка минус расходы</span>
              </div>
              <div className="adm-metric">
                <span className="adm-metric-label">MRR</span>
                <strong>{formatMoney(data.mrrMinor)}</strong>
                <span className="adm-metric-hint">месячная выручка</span>
              </div>
            </div>

            <div className="adm-two-col">
              <Card title="По тарифам" description="Выручка и число платежей">
                <DataState loading={false} isEmpty={byPlan.length === 0} emptyText="Платежей за период нет">
                  <Table>
                    <thead>
                      <tr>
                        <th>Тариф</th>
                        <th>Платежей</th>
                        <th>Выручка</th>
                      </tr>
                    </thead>
                    <tbody>
                      {byPlan.map((row) => (
                        <tr key={row.code}>
                          <td className="adm-code">{row.code}</td>
                          <td>{formatNumber(row.payments)}</td>
                          <td>{formatMoney(row.revenueMinor)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                </DataState>
              </Card>

              <Card title="Динамика по дням" description="Выручка, расходы и расход нейронов">
                <DataState loading={false} isEmpty={byDay.length === 0} emptyText="Данных по дням нет">
                  <Table>
                    <thead>
                      <tr>
                        <th>День</th>
                        <th>Выручка</th>
                        <th>Расходы</th>
                        <th>Нейроны</th>
                      </tr>
                    </thead>
                    <tbody>
                      {byDay.map((row) => (
                        <tr key={row.day}>
                          <td>{formatDate(row.day)}</td>
                          <td>
                            <div className="adm-bar-cell">
                              {formatMoney(row.revenueMinor)}
                              <span className="adm-progress">
                                <span style={{ width: `${Math.max(0, (row.revenueMinor / maxRevenue) * 100)}%` }} />
                              </span>
                            </div>
                          </td>
                          <td>{formatMoney(row.expensesMinor)}</td>
                          <td>{formatNumber(row.neurons)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                </DataState>
              </Card>
            </div>

            <Card title="Последние расходы" description="Пять последних записей">
              <DataState
                loading={false}
                isEmpty={(data.recentExpenses ?? []).length === 0}
                emptyText="Расходы не учтены"
              >
                <Table>
                  <thead>
                    <tr>
                      <th>Дата</th>
                      <th>Категория</th>
                      <th>Сумма</th>
                      <th>Заметка</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(data.recentExpenses ?? []).map((expense) => (
                      <tr key={expense.id}>
                        <td>{formatDateTime(expense.spentAt)}</td>
                        <td>{expense.category}</td>
                        <td>{formatMoney(expense.amountMinor)}</td>
                        <td>{expense.note || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </DataState>
            </Card>
          </>
        ) : null}
      </DataState>
    </>
  );
}
