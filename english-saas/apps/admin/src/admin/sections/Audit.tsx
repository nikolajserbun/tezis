import { useEffect, useState } from "react";
import type { AdminAuditDto } from "@english-saas/shared";
import { api, getErrorMessage } from "../../lib/api";
import { formatDateTime, shortId } from "../../lib/format";
import { Card, DataState, FilterTabs, PageHeader, Pagination, Table } from "../../components/ui";

type Filter = "ALL" | "CREATE" | "UPDATE" | "DELETE" | "OTHER";
const PAGE_SIZE = 20;

function groupOf(action: string): Filter {
  const value = action.toUpperCase();
  if (value.includes("CREATE") || value.includes("ADD")) return "CREATE";
  if (value.includes("UPDATE") || value.includes("PATCH") || value.includes("EDIT")) return "UPDATE";
  if (value.includes("DELETE") || value.includes("REMOVE") || value.includes("REVOKE")) return "DELETE";
  return "OTHER";
}

function stringifyDiff(diff: unknown): string {
  try {
    const text = JSON.stringify(diff ?? null, null, 2);
    return text.length > 3000 ? `${text.slice(0, 3000)}\n…` : text;
  } catch {
    return "Не удалось отобразить изменения";
  }
}

export function Audit() {
  const [items, setItems] = useState<AdminAuditDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tick, setTick] = useState(0);
  const [filter, setFilter] = useState<Filter>("ALL");
  const [offset, setOffset] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    void api.admin
      .audit()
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
  const visible = filter === "ALL" ? items : items.filter((item) => groupOf(item.action) === filter);
  const paged = visible.slice(offset, offset + PAGE_SIZE);
  const count = (value: Filter) => (value === "ALL" ? items.length : items.filter((item) => groupOf(item.action) === value).length);

  return (
    <>
      <PageHeader title="Журнал изменений" description="Кто и когда изменял данные системы" />
      <Card>
        <FilterTabs<Filter>
          value={filter}
          onChange={(value) => {
            setFilter(value);
            setOffset(0);
          }}
          items={[
            { value: "ALL", label: "Все", count: count("ALL") },
            { value: "CREATE", label: "Создание", count: count("CREATE") },
            { value: "UPDATE", label: "Изменение", count: count("UPDATE") },
            { value: "DELETE", label: "Удаление", count: count("DELETE") },
            { value: "OTHER", label: "Прочее", count: count("OTHER") },
          ]}
        />
        <DataState
          loading={loading}
          error={error}
          isEmpty={paged.length === 0}
          emptyText={filter === "ALL" ? "Записей пока нет" : "В этой категории записей нет"}
          onRetry={reload}
        >
          <Table>
            <thead>
              <tr>
                <th>Время</th>
                <th>Кто</th>
                <th>Действие</th>
                <th>Объект</th>
                <th>ID объекта</th>
                <th>Изменения</th>
              </tr>
            </thead>
            <tbody>
              {paged.map((entry) => (
                <tr key={entry.id}>
                  <td>{formatDateTime(entry.createdAt)}</td>
                  <td>{entry.actor || "Система"}</td>
                  <td className="adm-code">{entry.action}</td>
                  <td>{entry.targetType || "—"}</td>
                  <td>{shortId(entry.targetId)}</td>
                  <td>
                    <details className="adm-diff">
                      <summary>Показать</summary>
                      <pre>{stringifyDiff(entry.diff)}</pre>
                    </details>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
          <Pagination offset={offset} limit={PAGE_SIZE} total={visible.length} onChange={setOffset} />
        </DataState>
      </Card>
    </>
  );
}
