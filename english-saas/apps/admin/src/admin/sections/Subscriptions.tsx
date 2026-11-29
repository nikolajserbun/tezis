import { useEffect, useState } from "react";
import type { AdminSubscriptionDto } from "@english-saas/shared";
import { api, getErrorMessage } from "../../lib/api";
import { formatDate, shortId } from "../../lib/format";
import { useToast } from "../../components/ToastHost";
import { Card, ConfirmDialog, DataState, FilterTabs, PageHeader, StatusBadge, Table } from "../../components/ui";

type Filter = "ALL" | "ACTIVE" | "CANCELED" | "EXPIRED" | "OTHER";
type Pending = { subscription: AdminSubscriptionDto; kind: "cancel" | "revoke" };

function filterOf(status: string): Filter {
  const value = (status || "").toUpperCase();
  if (value === "ACTIVE" || value === "TRIALING") return "ACTIVE";
  if (value === "CANCELED" || value === "CANCELLED") return "CANCELED";
  if (value === "EXPIRED") return "EXPIRED";
  return "OTHER";
}

export function Subscriptions() {
  const { showToast } = useToast();
  const [items, setItems] = useState<AdminSubscriptionDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tick, setTick] = useState(0);
  const [filter, setFilter] = useState<Filter>("ALL");
  const [pending, setPending] = useState<Pending | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    void api.admin.subscriptions
      .list()
      .then((data) => {
        if (!cancelled) setItems(data);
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

  const reload = () => setTick((value) => value + 1);
  const visible = filter === "ALL" ? items : items.filter((item) => filterOf(item.status) === filter);
  const count = (value: Filter) => (value === "ALL" ? items.length : items.filter((item) => filterOf(item.status) === value).length);

  const confirm = () => {
    if (!pending) return;
    setBusy(true);
    const action =
      pending.kind === "cancel"
        ? api.admin.subscriptions.cancel(pending.subscription.id).then(() => showToast("Подписка отменена", "success"))
        : api.admin.subscriptions.revoke(pending.subscription.id).then(() => showToast("Подписка отозвана", "success"));
    void action
      .then(() => {
        setPending(null);
        reload();
      })
      .catch((reason: unknown) => showToast(getErrorMessage(reason), "error"))
      .finally(() => setBusy(false));
  };

  return (
    <>
      <PageHeader title="Подписки" description="Активные и завершённые подписки пользователей" />
      <Card>
        <FilterTabs<Filter>
          value={filter}
          onChange={setFilter}
          items={[
            { value: "ALL", label: "Все", count: count("ALL") },
            { value: "ACTIVE", label: "Активные", count: count("ACTIVE") },
            { value: "CANCELED", label: "Отменённые", count: count("CANCELED") },
            { value: "EXPIRED", label: "Истёкшие", count: count("EXPIRED") },
            { value: "OTHER", label: "Прочие", count: count("OTHER") },
          ]}
        />
        <DataState
          loading={loading}
          error={error}
          isEmpty={visible.length === 0}
          emptyText={filter === "ALL" ? "Подписок пока нет" : "В этом статусе подписок нет"}
          onRetry={reload}
        >
          <Table>
            <thead>
              <tr>
                <th>Пользователь</th>
                <th>Тариф</th>
                <th>Статус</th>
                <th>Провайдер</th>
                <th>Начало</th>
                <th>Окончание</th>
                <th>ID</th>
                <th className="adm-col-actions">Действия</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((subscription) => (
                <tr key={subscription.id}>
                  <td>
                    <strong>{subscription.userEmail || "Без email"}</strong>
                    {subscription.telegramId ? (
                      <div className="adm-cell-sub">TG {subscription.telegramId}</div>
                    ) : null}
                  </td>
                  <td>
                    <strong>{subscription.planName || subscription.planCode}</strong>
                    <div className="adm-cell-sub">{subscription.planCode}</div>
                  </td>
                  <td>
                    <StatusBadge status={subscription.status} />
                  </td>
                  <td>{subscription.provider || "—"}</td>
                  <td>{formatDate(subscription.startedAt)}</td>
                  <td>{formatDate(subscription.endsAt)}</td>
                  <td className="adm-code">{shortId(subscription.id)}</td>
                  <td className="adm-col-actions">
                    <div className="adm-row-actions">
                      <button
                        type="button"
                        className="adm-btn adm-btn-ghost adm-btn-sm"
                        onClick={() => setPending({ subscription, kind: "cancel" })}
                      >
                        Отменить
                      </button>
                      <button
                        type="button"
                        className="adm-btn adm-btn-ghost adm-btn-sm"
                        onClick={() => setPending({ subscription, kind: "revoke" })}
                      >
                        Отозвать
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        </DataState>
      </Card>

      <ConfirmDialog
        open={Boolean(pending)}
        title={pending?.kind === "revoke" ? "Отозвать подписку?" : "Отменить подписку?"}
        message={
          pending?.kind === "revoke"
            ? "Подписка будет удалена из системы без возможности восстановления."
            : "Подписка будет отменена: продление и списания остановятся."
        }
        confirmLabel={pending?.kind === "revoke" ? "Отозвать" : "Отменить"}
        busy={busy}
        onConfirm={confirm}
        onClose={() => setPending(null)}
      />
    </>
  );
}
