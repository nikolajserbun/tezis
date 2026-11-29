import { useEffect, useState } from "react";
import type { AdminUserDto } from "@english-saas/shared";
import { api, getErrorMessage } from "../../lib/api";
import { formatDate, formatNumber, shortId } from "../../lib/format";
import { useToast } from "../../components/ToastHost";
import {
  Card,
  ConfirmDialog,
  DataState,
  Field,
  Modal,
  PageHeader,
  Pagination,
  StatusBadge,
  Table,
} from "../../components/ui";

const LIMIT = 20;

type EditForm = {
  status: "ACTIVE" | "BLOCKED";
  planCode: "FREE" | "START" | "PRO";
  bonus: string;
};

export function Users() {
  const { showToast } = useToast();
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [offset, setOffset] = useState(0);
  const [items, setItems] = useState<AdminUserDto[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tick, setTick] = useState(0);
  const [editing, setEditing] = useState<AdminUserDto | null>(null);
  const [form, setForm] = useState<EditForm>({ status: "ACTIVE", planCode: "FREE", bonus: "0" });
  const [saving, setSaving] = useState(false);
  const [blocking, setBlocking] = useState<AdminUserDto | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    void api.admin
      .users({ query: query || undefined, limit: LIMIT, offset })
      .then((result) => {
        if (cancelled) return;
        setItems(result.items);
        setTotal(result.total);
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
  }, [query, offset, tick]);

  const openEditor = (user: AdminUserDto) => {
    setEditing(user);
    setForm({
      status: user.status === "BLOCKED" ? "BLOCKED" : "ACTIVE",
      planCode: user.planCode,
      bonus: String(user.neuronBonus ?? 0),
    });
  };

  const save = () => {
    if (!editing) return;
    const bonus = Number(form.bonus);
    setSaving(true);
    void api.admin
      .updateUser(editing.id, { status: form.status, planCode: form.planCode, neuronBonus: bonus })
      .then(() => {
        showToast("Пользователь обновлён", "success");
        setEditing(null);
        setTick((value) => value + 1);
      })
      .catch((reason: unknown) => showToast(getErrorMessage(reason), "error"))
      .finally(() => setSaving(false));
  };

  const confirmBlock = () => {
    if (!blocking) return;
    const nextStatus = blocking.status === "BLOCKED" ? "ACTIVE" : "BLOCKED";
    setConfirmBusy(true);
    void api.admin
      .updateUser(blocking.id, { status: nextStatus })
      .then(() => {
        showToast(nextStatus === "BLOCKED" ? "Пользователь заблокирован" : "Пользователь разблокирован", "success");
        setBlocking(null);
        setTick((value) => value + 1);
      })
      .catch((reason: unknown) => showToast(getErrorMessage(reason), "error"))
      .finally(() => setConfirmBusy(false));
  };

  return (
    <>
      <PageHeader title="Пользователи" description="Поиск, тарифы и бонусные нейроны" />
      <Card>
        <form
          className="adm-filter-row"
          onSubmit={(event) => {
            event.preventDefault();
            setQuery(search.trim());
            setOffset(0);
          }}
        >
          <input
            className="adm-input adm-input-search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Email, имя или Telegram ID"
            aria-label="Поиск пользователей"
          />
          <button type="submit" className="adm-btn adm-btn-primary">
            Найти
          </button>
          {query ? (
            <button
              type="button"
              className="adm-btn adm-btn-ghost"
              onClick={() => {
                setSearch("");
                setQuery("");
                setOffset(0);
              }}
            >
              Сбросить
            </button>
          ) : null}
        </form>
        <DataState
          loading={loading}
          error={error}
          isEmpty={items.length === 0}
          emptyText={query ? "Ничего не найдено" : "Пользователей пока нет"}
          onRetry={() => setTick((value) => value + 1)}
        >
          <Table>
            <thead>
              <tr>
                <th>Пользователь</th>
                <th>Telegram</th>
                <th>Роль</th>
                <th>Статус</th>
                <th>Тариф</th>
                <th>Подписка</th>
                <th>Бонус</th>
                <th>Уроков</th>
                <th>Создан</th>
                <th className="adm-col-actions">Действия</th>
              </tr>
            </thead>
            <tbody>
              {items.map((user) => (
                <tr key={user.id}>
                  <td>
                    <strong>{user.name || "Без имени"}</strong>
                    <div className="adm-cell-sub">{user.email || shortId(user.id)}</div>
                  </td>
                  <td>{user.telegramUsername ? `@${user.telegramUsername}` : user.telegramId || "—"}</td>
                  <td>
                    <StatusBadge status={user.role} />
                  </td>
                  <td>
                    <StatusBadge status={user.status} />
                  </td>
                  <td>
                    <StatusBadge status={user.planCode} />
                  </td>
                  <td>{user.subscriptionStatus || "—"}</td>
                  <td>{formatNumber(user.neuronBonus)}</td>
                  <td>{formatNumber(user.lessonsCompleted)}</td>
                  <td>{formatDate(user.createdAt)}</td>
                  <td className="adm-col-actions">
                    <div className="adm-row-actions">
                      <button type="button" className="adm-btn adm-btn-ghost adm-btn-sm" onClick={() => openEditor(user)}>
                        Изменить
                      </button>
                      <button
                        type="button"
                        className="adm-btn adm-btn-ghost adm-btn-sm"
                        onClick={() => setBlocking(user)}
                      >
                        {user.status === "BLOCKED" ? "Разблокировать" : "Заблокировать"}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
          <Pagination offset={offset} limit={LIMIT} total={total} onChange={setOffset} />
        </DataState>
      </Card>

      <Modal
        open={Boolean(editing)}
        title="Изменение пользователя"
        onClose={() => setEditing(null)}
        footer={
          <>
            <button type="button" className="adm-btn adm-btn-ghost" onClick={() => setEditing(null)} disabled={saving}>
              Отмена
            </button>
            <button type="button" className="adm-btn adm-btn-primary" onClick={save} disabled={saving}>
              {saving ? "Сохраняем…" : "Сохранить"}
            </button>
          </>
        }
      >
        {editing ? (
          <div className="adm-form-grid">
            <div className="adm-form-note">
              {editing.name || "Без имени"} · {editing.email || shortId(editing.id)}
            </div>
            <Field label="Статус">
              <select
                className="adm-select"
                value={form.status}
                onChange={(event) => setForm({ ...form, status: event.target.value as EditForm["status"] })}
              >
                <option value="ACTIVE">Активен</option>
                <option value="BLOCKED">Заблокирован</option>
              </select>
            </Field>
            <Field label="Тариф">
              <select
                className="adm-select"
                value={form.planCode}
                onChange={(event) => setForm({ ...form, planCode: event.target.value as EditForm["planCode"] })}
              >
                <option value="FREE">Бесплатный</option>
                <option value="START">Старт</option>
                <option value="PRO">Про</option>
              </select>
            </Field>
            <Field label="Бонусные нейроны" hint="Целое число от 0 до 1 000 000">
              <input
                className="adm-input"
                type="number"
                min={0}
                max={1000000}
                step={1}
                value={form.bonus}
                onChange={(event) => setForm({ ...form, bonus: event.target.value })}
              />
            </Field>
          </div>
        ) : null}
      </Modal>

      <ConfirmDialog
        open={Boolean(blocking)}
        title={blocking?.status === "BLOCKED" ? "Разблокировать пользователя?" : "Заблокировать пользователя?"}
        message={
          blocking?.status === "BLOCKED"
            ? `Пользователь ${blocking.name || blocking.email || shortId(blocking.id)} снова сможет входить.`
            : `Пользователь ${blocking?.name || blocking?.email || shortId(blocking?.id)} потеряет доступ.`
        }
        confirmLabel={blocking?.status === "BLOCKED" ? "Разблокировать" : "Заблокировать"}
        busy={confirmBusy}
        onConfirm={confirmBlock}
        onClose={() => setBlocking(null)}
      />
    </>
  );
}
