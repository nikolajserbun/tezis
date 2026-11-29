import { useEffect, useState } from "react";
import type { AdminPromoDto } from "@english-saas/shared";
import { api, getErrorMessage, type AdminPromoCreateInput, type AdminPromoPatchInput } from "../../lib/api";
import { formatDateTime, fromDateTimeInput, toDateTimeInput } from "../../lib/format";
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

type CreateForm = {
  code: string;
  kind: "SUBSCRIPTION" | "NEURONS";
  planCode: "START" | "PRO";
  neurons: string;
  maxUses: string;
  expiresAt: string;
};

type EditForm = {
  isActive: boolean;
  maxUses: string;
  expiresAt: string;
};

const emptyCreateForm: CreateForm = {
  code: "",
  kind: "SUBSCRIPTION",
  planCode: "START",
  neurons: "100",
  maxUses: "1",
  expiresAt: "",
};

export function Promos() {
  const { showToast } = useToast();
  const [items, setItems] = useState<AdminPromoDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tick, setTick] = useState(0);
  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState<CreateForm>(emptyCreateForm);
  const [editing, setEditing] = useState<AdminPromoDto | null>(null);
  const [editForm, setEditForm] = useState<EditForm>({ isActive: true, maxUses: "1", expiresAt: "" });
  const [deleting, setDeleting] = useState<AdminPromoDto | null>(null);
  const [busy, setBusy] = useState(false);
  const [redeemCode, setRedeemCode] = useState("");
  const [redeeming, setRedeeming] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    void api.admin
      .promos.list()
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

  const openEditor = (promo: AdminPromoDto) => {
    setEditing(promo);
    setEditForm({
      isActive: promo.isActive,
      maxUses: String(promo.maxUses),
      expiresAt: toDateTimeInput(promo.expiresAt),
    });
  };

  const submitCreate = () => {
    const expiresAt = fromDateTimeInput(createForm.expiresAt);
    const input: AdminPromoCreateInput = {
      code: createForm.code.trim().toUpperCase(),
      kind: createForm.kind,
      maxUses: Number(createForm.maxUses),
      ...(createForm.kind === "SUBSCRIPTION"
        ? { planCode: createForm.planCode }
        : { neurons: Number(createForm.neurons) }),
      ...(expiresAt ? { expiresAt } : {}),
    };
    setBusy(true);
    void api.admin.promos
      .create(input)
      .then(() => {
        showToast("Промокод создан", "success");
        setCreateOpen(false);
        setCreateForm(emptyCreateForm);
        reload();
      })
      .catch((reason: unknown) => showToast(getErrorMessage(reason), "error"))
      .finally(() => setBusy(false));
  };

  const submitEdit = () => {
    if (!editing) return;
    const input: AdminPromoPatchInput = {
      isActive: editForm.isActive,
      maxUses: Number(editForm.maxUses),
      expiresAt: fromDateTimeInput(editForm.expiresAt) ?? null,
    };
    setBusy(true);
    void api.admin.promos
      .update(editing.id, input)
      .then(() => {
        showToast("Промокод обновлён", "success");
        setEditing(null);
        reload();
      })
      .catch((reason: unknown) => showToast(getErrorMessage(reason), "error"))
      .finally(() => setBusy(false));
  };

  const toggle = (promo: AdminPromoDto) => {
    void api.admin.promos
      .update(promo.id, { isActive: !promo.isActive })
      .then(() => {
        showToast(promo.isActive ? "Промокод отключён" : "Промокод включён", "success");
        reload();
      })
      .catch((reason: unknown) => showToast(getErrorMessage(reason), "error"));
  };

  const remove = () => {
    if (!deleting) return;
    setBusy(true);
    void api.admin.promos
      .remove(deleting.id)
      .then(() => {
        showToast("Промокод удалён", "success");
        setDeleting(null);
        reload();
      })
      .catch((reason: unknown) => showToast(getErrorMessage(reason), "error"))
      .finally(() => setBusy(false));
  };

  const redeem = () => {
    setRedeeming(true);
    void api.admin
      .redeem(redeemCode.trim().toUpperCase())
      .then(() => {
        showToast("Промокод успешно применён к текущему аккаунту", "success");
        setRedeemCode("");
      })
      .catch((reason: unknown) => showToast(getErrorMessage(reason), "error"))
      .finally(() => setRedeeming(false));
  };

  return (
    <>
      <PageHeader
        title="Промокоды"
        description="Скидки на подписку и начисление нейронов"
        actions={
          <button type="button" className="adm-btn adm-btn-primary" onClick={() => setCreateOpen(true)}>
            + Новый промокод
          </button>
        }
      />

      <Card title="Проверка кода" description="Применяет код к аккаунту текущего администратора">
        <div className="adm-filter-row">
          <input
            className="adm-input adm-input-search"
            value={redeemCode}
            onChange={(event) => setRedeemCode(event.target.value)}
            placeholder="Например, START20"
            aria-label="Код промокода"
          />
          <button type="button" className="adm-btn adm-btn-ghost" onClick={redeem} disabled={redeeming || !redeemCode.trim()}>
            {redeeming ? "Применяем…" : "Применить"}
          </button>
        </div>
      </Card>

      <Card>
        <DataState
          loading={loading}
          error={error}
          isEmpty={items.length === 0}
          emptyText="Промокодов пока нет"
          onRetry={reload}
        >
          <Table>
            <thead>
              <tr>
                <th>Код</th>
                <th>Тип</th>
                <th>Значение</th>
                <th>Использования</th>
                <th>Статус</th>
                <th>Действует до</th>
                <th>Создан</th>
                <th className="adm-col-actions">Действия</th>
              </tr>
            </thead>
            <tbody>
              {items.map((promo) => (
                <tr key={promo.id}>
                  <td>
                    <strong className="adm-code">{promo.code}</strong>
                  </td>
                  <td>
                    <StatusBadge status={promo.kind} />
                  </td>
                  <td>
                    {promo.kind === "SUBSCRIPTION" ? (
                      <StatusBadge status={promo.planCode} />
                    ) : (
                      `${promo.neurons} нейронов`
                    )}
                  </td>
                  <td>
                    <div className="adm-usage">
                      {promo.usedCount} / {promo.maxUses}
                      <span className="adm-progress">
                        <span
                          style={{ width: `${Math.min(100, (promo.usedCount / Math.max(1, promo.maxUses)) * 100)}%` }}
                        />
                      </span>
                    </div>
                  </td>
                  <td>
                    <StatusBadge status={promo.isActive ? "ACTIVE" : "BLOCKED"} />
                  </td>
                  <td>{formatDateTime(promo.expiresAt)}</td>
                  <td>{formatDateTime(promo.createdAt)}</td>
                  <td className="adm-col-actions">
                    <div className="adm-row-actions">
                      <button type="button" className="adm-btn adm-btn-ghost adm-btn-sm" onClick={() => toggle(promo)}>
                        {promo.isActive ? "Выключить" : "Включить"}
                      </button>
                      <button type="button" className="adm-btn adm-btn-ghost adm-btn-sm" onClick={() => openEditor(promo)}>
                        Изменить
                      </button>
                      <button type="button" className="adm-btn adm-btn-ghost adm-btn-sm" onClick={() => setDeleting(promo)}>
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
        title="Новый промокод"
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
        <div className="adm-form-grid">
          <Field label="Код" hint="Латинские буквы, цифры, - и _">
            <input
              className="adm-input"
              value={createForm.code}
              onChange={(event) => setCreateForm({ ...createForm, code: event.target.value })}
              placeholder="SUMMER2026"
            />
          </Field>
          <Field label="Тип">
            <select
              className="adm-select"
              value={createForm.kind}
              onChange={(event) =>
                setCreateForm({ ...createForm, kind: event.target.value as CreateForm["kind"] })
              }
            >
              <option value="SUBSCRIPTION">Подписка</option>
              <option value="NEURONS">Нейроны</option>
            </select>
          </Field>
          {createForm.kind === "SUBSCRIPTION" ? (
            <Field label="Тариф">
              <select
                className="adm-select"
                value={createForm.planCode}
                onChange={(event) =>
                  setCreateForm({ ...createForm, planCode: event.target.value as CreateForm["planCode"] })
                }
              >
                <option value="START">Старт</option>
                <option value="PRO">Про</option>
              </select>
            </Field>
          ) : (
            <Field label="Количество нейронов">
              <input
                className="adm-input"
                type="number"
                min={1}
                value={createForm.neurons}
                onChange={(event) => setCreateForm({ ...createForm, neurons: event.target.value })}
              />
            </Field>
          )}
          <Field label="Максимум применений">
            <input
              className="adm-input"
              type="number"
              min={1}
              value={createForm.maxUses}
              onChange={(event) => setCreateForm({ ...createForm, maxUses: event.target.value })}
            />
          </Field>
          <Field label="Срок действия" hint="Необязательно">
            <input
              className="adm-input"
              type="datetime-local"
              value={createForm.expiresAt}
              onChange={(event) => setCreateForm({ ...createForm, expiresAt: event.target.value })}
            />
          </Field>
        </div>
      </Modal>

      <Modal
        open={Boolean(editing)}
        title={`Изменение ${editing?.code ?? "промокода"}`}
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
        <div className="adm-form-grid">
          <CheckboxField
            label="Промокод активен"
            checked={editForm.isActive}
            onChange={(checked) => setEditForm({ ...editForm, isActive: checked })}
          />
          <Field label="Максимум применений">
            <input
              className="adm-input"
              type="number"
              min={1}
              value={editForm.maxUses}
              onChange={(event) => setEditForm({ ...editForm, maxUses: event.target.value })}
            />
          </Field>
          <Field label="Срок действия" hint="Оставьте пустым, чтобы убрать ограничение">
            <input
              className="adm-input"
              type="datetime-local"
              value={editForm.expiresAt}
              onChange={(event) => setEditForm({ ...editForm, expiresAt: event.target.value })}
            />
          </Field>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Удалить промокод?"
        message={`Код ${deleting?.code ?? ""} будет удалён без возможности восстановления.`}
        confirmLabel="Удалить"
        busy={busy}
        onConfirm={remove}
        onClose={() => setDeleting(null)}
      />
    </>
  );
}
