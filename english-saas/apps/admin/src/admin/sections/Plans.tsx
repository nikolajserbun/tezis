import { useEffect, useState } from "react";
import type { AdminPlanDto } from "@english-saas/shared";
import { api, getErrorMessage, type AdminPlanCreateInput, type AdminPlanPatchInput } from "../../lib/api";
import { formatMoney, formatNumber } from "../../lib/format";
import { useToast } from "../../components/ToastHost";
import {
  Card,
  CheckboxField,
  ConfirmDialog,
  DataState,
  Field,
  Modal,
  PageHeader,
  StatusBadge,
  Table,
} from "../../components/ui";

type PlanForm = {
  code: string;
  name: string;
  description: string;
  priceRub: string;
  currency: string;
  interval: string;
  isActive: boolean;
  featuresText: string;
  lessonsPerDay: string;
  neuronsPerDay: string;
};

const emptyForm: PlanForm = {
  code: "",
  name: "",
  description: "",
  priceRub: "0",
  currency: "RUB",
  interval: "MONTH",
  isActive: true,
  featuresText: "",
  lessonsPerDay: "",
  neuronsPerDay: "0",
};

function parseFeatures(text: string): string[] {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

function parseOptionalInt(value: string): number | null {
  if (!value.trim()) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.trunc(parsed) : null;
}

function toForm(plan: AdminPlanDto): PlanForm {
  return {
    code: plan.code,
    name: plan.name,
    description: plan.description ?? "",
    priceRub: String((plan.priceMinor ?? 0) / 100),
    currency: plan.currency || "RUB",
    interval: plan.interval || "MONTH",
    isActive: plan.isActive,
    featuresText: (plan.features ?? []).join("\n"),
    lessonsPerDay: plan.limits?.lessonsPerDay === null ? "" : String(plan.limits?.lessonsPerDay ?? ""),
    neuronsPerDay: String(plan.limits?.neuronsPerDay ?? 0),
  };
}

export function Plans() {
  const { showToast } = useToast();
  const [items, setItems] = useState<AdminPlanDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tick, setTick] = useState(0);
  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState<PlanForm>(emptyForm);
  const [editing, setEditing] = useState<AdminPlanDto | null>(null);
  const [editForm, setEditForm] = useState<PlanForm>(emptyForm);
  const [deleting, setDeleting] = useState<AdminPlanDto | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    void api.admin.plans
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

  const buildPayload = (form: PlanForm): Omit<AdminPlanCreateInput, "code"> => ({
    name: form.name.trim(),
    description: form.description.trim() || null,
    priceMinor: Math.round(Number(form.priceRub) * 100),
    currency: form.currency.trim().toUpperCase() || "RUB",
    interval: form.interval.trim().toUpperCase() || "MONTH",
    isActive: form.isActive,
    features: parseFeatures(form.featuresText),
    limits: {
      lessonsPerDay: parseOptionalInt(form.lessonsPerDay),
      neuronsPerDay: Number(form.neuronsPerDay) || 0,
    },
  });

  const submitCreate = () => {
    const input: AdminPlanCreateInput = { ...buildPayload(createForm), code: createForm.code.trim().toUpperCase() };
    setBusy(true);
    void api.admin.plans
      .create(input)
      .then(() => {
        showToast("Тариф создан", "success");
        setCreateOpen(false);
        setCreateForm(emptyForm);
        reload();
      })
      .catch((reason: unknown) => showToast(getErrorMessage(reason), "error"))
      .finally(() => setBusy(false));
  };

  const submitEdit = () => {
    if (!editing) return;
    const base = buildPayload(editForm);
    const patch: AdminPlanPatchInput = {
      name: base.name,
      description: base.description,
      priceMinor: base.priceMinor,
      isActive: base.isActive,
      features: base.features,
      limits: base.limits,
    };
    setBusy(true);
    void api.admin.plans
      .update(editing.id, patch)
      .then(() => {
        showToast("Тариф обновлён", "success");
        setEditing(null);
        reload();
      })
      .catch((reason: unknown) => showToast(getErrorMessage(reason), "error"))
      .finally(() => setBusy(false));
  };

  const remove = () => {
    if (!deleting) return;
    setBusy(true);
    void api.admin.plans
      .remove(deleting.id)
      .then(() => {
        showToast("Тариф удалён", "success");
        setDeleting(null);
        reload();
      })
      .catch((reason: unknown) => showToast(getErrorMessage(reason), "error"))
      .finally(() => setBusy(false));
  };

  const formFields = (form: PlanForm, setForm: (next: PlanForm) => void) => (
    <div className="adm-form-grid">
      <Field label="Код тарифа" hint="Например, START или PRO">
        <input
          className="adm-input"
          value={form.code}
          onChange={(event) => setForm({ ...form, code: event.target.value })}
          disabled={Boolean(editing)}
        />
      </Field>
      <Field label="Название">
        <input
          className="adm-input"
          value={form.name}
          onChange={(event) => setForm({ ...form, name: event.target.value })}
        />
      </Field>
      <Field label="Описание">
        <input
          className="adm-input"
          value={form.description}
          onChange={(event) => setForm({ ...form, description: event.target.value })}
        />
      </Field>
      <Field label="Цена, ₽">
        <input
          className="adm-input"
          type="number"
          min={0}
          step="0.01"
          value={form.priceRub}
          onChange={(event) => setForm({ ...form, priceRub: event.target.value })}
        />
      </Field>
      <Field label="Валюта">
        <input
          className="adm-input"
          value={form.currency}
          onChange={(event) => setForm({ ...form, currency: event.target.value })}
        />
      </Field>
      <Field label="Период">
        <input
          className="adm-input"
          value={form.interval}
          onChange={(event) => setForm({ ...form, interval: event.target.value })}
        />
      </Field>
      <Field label="Уроков в день" hint="Пусто — без ограничения">
        <input
          className="adm-input"
          type="number"
          min={1}
          value={form.lessonsPerDay}
          onChange={(event) => setForm({ ...form, lessonsPerDay: event.target.value })}
        />
      </Field>
      <Field label="Нейронов в день">
        <input
          className="adm-input"
          type="number"
          min={0}
          value={form.neuronsPerDay}
          onChange={(event) => setForm({ ...form, neuronsPerDay: event.target.value })}
        />
      </Field>
      <Field label="Возможности" hint="По одной на строку">
        <textarea
          className="adm-textarea"
          rows={4}
          value={form.featuresText}
          onChange={(event) => setForm({ ...form, featuresText: event.target.value })}
        />
      </Field>
      <CheckboxField
        label="Тариф активен"
        checked={form.isActive}
        onChange={(checked) => setForm({ ...form, isActive: checked })}
      />
    </div>
  );

  return (
    <>
      <PageHeader
        title="Тарифы"
        description="Стоимость, лимиты и возможности подписок"
        actions={
          <button
            type="button"
            className="adm-btn adm-btn-primary"
            onClick={() => {
              setCreateForm(emptyForm);
              setCreateOpen(true);
            }}
          >
            + Новый тариф
          </button>
        }
      />
      <Card>
        <DataState
          loading={loading}
          error={error}
          isEmpty={items.length === 0}
          emptyText="Тарифов пока нет"
          onRetry={reload}
        >
          <Table>
            <thead>
              <tr>
                <th>Код</th>
                <th>Название</th>
                <th>Цена</th>
                <th>Период</th>
                <th>Лимиты</th>
                <th>Возможности</th>
                <th>Статус</th>
                <th className="adm-col-actions">Действия</th>
              </tr>
            </thead>
            <tbody>
              {items.map((plan) => (
                <tr key={plan.id}>
                  <td>
                    <strong className="adm-code">{plan.code}</strong>
                  </td>
                  <td>
                    <strong>{plan.name}</strong>
                    {plan.description ? <div className="adm-cell-sub">{plan.description}</div> : null}
                  </td>
                  <td>{formatMoney(plan.priceMinor, plan.currency)}</td>
                  <td>{plan.interval}</td>
                  <td>
                    {formatNumber(plan.limits?.lessonsPerDay)} уроков / {formatNumber(plan.limits?.neuronsPerDay)} нейронов
                  </td>
                  <td>{(plan.features ?? []).length}</td>
                  <td>
                    <StatusBadge status={plan.isActive ? "ACTIVE" : "BLOCKED"} />
                  </td>
                  <td className="adm-col-actions">
                    <div className="adm-row-actions">
                      <button
                        type="button"
                        className="adm-btn adm-btn-ghost adm-btn-sm"
                        onClick={() => {
                          setEditing(plan);
                          setEditForm(toForm(plan));
                        }}
                      >
                        Изменить
                      </button>
                      <button type="button" className="adm-btn adm-btn-ghost adm-btn-sm" onClick={() => setDeleting(plan)}>
                        Удалить
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        </DataState>
      </Card>

      <Modal
        open={createOpen}
        title="Новый тариф"
        onClose={() => setCreateOpen(false)}
        footer={
          <>
            <button type="button" className="adm-btn adm-btn-ghost" onClick={() => setCreateOpen(false)} disabled={busy}>
              Отмена
            </button>
            <button type="button" className="adm-btn adm-btn-primary" onClick={submitCreate} disabled={busy}>
              {busy ? "Создаём…" : "Создать"}
            </button>
          </>
        }
      >
        {formFields(createForm, setCreateForm)}
      </Modal>

      <Modal
        open={Boolean(editing)}
        title={`Изменение тарифа ${editing?.code ?? ""}`}
        onClose={() => setEditing(null)}
        footer={
          <>
            <button type="button" className="adm-btn adm-btn-ghost" onClick={() => setEditing(null)} disabled={busy}>
              Отмена
            </button>
            <button type="button" className="adm-btn adm-btn-primary" onClick={submitEdit} disabled={busy}>
              {busy ? "Сохраняем…" : "Сохранить"}
            </button>
          </>
        }
      >
        {formFields(editForm, setEditForm)}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Удалить тариф?"
        message={`Тариф ${deleting?.name ?? ""} будет удалён. Убедитесь, что на него нет активных подписок.`}
        confirmLabel="Удалить"
        busy={busy}
        onConfirm={remove}
        onClose={() => setDeleting(null)}
      />
    </>
  );
}
