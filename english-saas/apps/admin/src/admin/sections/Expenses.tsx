import { useEffect, useState } from "react";
import type { AdminExpenseDto } from "@english-saas/shared";
import { api, getErrorMessage } from "../../lib/api";
import { formatDateTime, formatMoney, fromDateTimeInput } from "../../lib/format";
import { useToast } from "../../components/ToastHost";
import {
  Card,
  ConfirmDialog,
  DataState,
  Field,
  Modal,
  PageHeader,
  Table,
} from "../../components/ui";

type ExpenseForm = {
  amountRub: string;
  category: string;
  note: string;
  spentAt: string;
};

const emptyForm: ExpenseForm = { amountRub: "", category: "", note: "", spentAt: "" };

export function Expenses() {
  const { showToast } = useToast();
  const [items, setItems] = useState<AdminExpenseDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tick, setTick] = useState(0);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<ExpenseForm>(emptyForm);
  const [deleting, setDeleting] = useState<AdminExpenseDto | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    void api.admin.expenses
      .list()
      .then((data) => {
        if (!cancelled) setItems([...data].sort((a, b) => b.spentAt.localeCompare(a.spentAt)));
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

  const submit = () => {
    const spentAt = fromDateTimeInput(form.spentAt);
    setBusy(true);
    void api.admin.expenses
      .create({
        amount: Math.round(Number(form.amountRub) * 100),
        category: form.category.trim(),
        note: form.note.trim() || undefined,
        ...(spentAt ? { spentAt } : {}),
      })
      .then(() => {
        showToast("Расход добавлен", "success");
        setOpen(false);
        setForm(emptyForm);
        reload();
      })
      .catch((reason: unknown) => showToast(getErrorMessage(reason), "error"))
      .finally(() => setBusy(false));
  };

  const remove = () => {
    if (!deleting) return;
    setBusy(true);
    void api.admin.expenses
      .remove(deleting.id)
      .then(() => {
        showToast("Расход удалён", "success");
        setDeleting(null);
        reload();
      })
      .catch((reason: unknown) => showToast(getErrorMessage(reason), "error"))
      .finally(() => setBusy(false));
  };

  return (
    <>
      <PageHeader
        title="Расходы"
        description="Учёт расходов для расчёта прибыли"
        actions={
          <button
            type="button"
            className="adm-btn adm-btn-primary"
            onClick={() => {
              setForm(emptyForm);
              setOpen(true);
            }}
          >
            + Добавить расход
          </button>
        }
      />
      <Card>
        <DataState
          loading={loading}
          error={error}
          isEmpty={items.length === 0}
          emptyText="Расходов пока нет"
          onRetry={reload}
        >
          <Table>
            <thead>
              <tr>
                <th>Дата</th>
                <th>Категория</th>
                <th>Сумма</th>
                <th>Заметка</th>
                <th>ID</th>
                <th className="adm-col-actions">Действия</th>
              </tr>
            </thead>
            <tbody>
              {items.map((expense) => (
                <tr key={expense.id}>
                  <td>{formatDateTime(expense.spentAt)}</td>
                  <td>
                    <strong>{expense.category}</strong>
                  </td>
                  <td>{formatMoney(expense.amountMinor)}</td>
                  <td>{expense.note || "—"}</td>
                  <td className="adm-code">{expense.id.slice(0, 8)}</td>
                  <td className="adm-col-actions">
                    <button type="button" className="adm-btn adm-btn-ghost adm-btn-sm" onClick={() => setDeleting(expense)}>
                      Удалить
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        </DataState>
      </Card>

      <Modal
        open={open}
        title="Новый расход"
        onClose={() => setOpen(false)}
        footer={
          <>
            <button type="button" className="adm-btn adm-btn-ghost" onClick={() => setOpen(false)} disabled={busy}>
              Отмена
            </button>
            <button type="button" className="adm-btn adm-btn-primary" onClick={submit} disabled={busy}>
              {busy ? "Сохраняем…" : "Добавить"}
            </button>
          </>
        }
      >
        <div className="adm-form-grid">
          <Field label="Сумма, ₽">
            <input
              className="adm-input"
              type="number"
              min="0.01"
              step="0.01"
              value={form.amountRub}
              onChange={(event) => setForm({ ...form, amountRub: event.target.value })}
              placeholder="0,00"
            />
          </Field>
          <Field label="Категория">
            <input
              className="adm-input"
              value={form.category}
              onChange={(event) => setForm({ ...form, category: event.target.value })}
              placeholder="Реклама, серверы, подписки…"
            />
          </Field>
          <Field label="Дата и время" hint="По умолчанию — текущее время">
            <input
              className="adm-input"
              type="datetime-local"
              value={form.spentAt}
              onChange={(event) => setForm({ ...form, spentAt: event.target.value })}
            />
          </Field>
          <Field label="Заметка" hint="Необязательно">
            <textarea
              className="adm-textarea"
              rows={3}
              value={form.note}
              onChange={(event) => setForm({ ...form, note: event.target.value })}
            />
          </Field>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Удалить расход?"
        message={`Запись «${deleting?.category ?? ""}» на сумму ${formatMoney(deleting?.amountMinor)} будет удалена.`}
        confirmLabel="Удалить"
        busy={busy}
        onConfirm={remove}
        onClose={() => setDeleting(null)}
      />
    </>
  );
}
