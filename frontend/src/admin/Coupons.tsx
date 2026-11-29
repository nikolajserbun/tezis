import { useState, type FormEvent } from 'react'
import { useApi, type Coupon, type Product } from '../lib/api'
import { Field, Modal, PageHeader } from '../components/ui'
import { date, neurons, plural } from '../lib/format'
import { DataState, RowActions, ToastHost, useAdminActions } from './shared'

interface CouponForm {
  code: string
  title: string
  description: string
  bonusNeurons: string
  trialDays: string
  productId: string
  maxUses: string
  expiresAt: string
  isActive: boolean
}

function emptyForm(): CouponForm {
  return {
    code: '',
    title: '',
    description: '',
    bonusNeurons: '',
    trialDays: '',
    productId: '',
    maxUses: '1',
    expiresAt: '',
    isActive: true,
  }
}

function formFromCoupon(coupon: Coupon): CouponForm {
  return {
    code: coupon.code,
    title: coupon.title,
    description: coupon.description,
    bonusNeurons: String(coupon.bonus_neurons),
    trialDays: coupon.trial_days === null ? '' : String(coupon.trial_days),
    productId: coupon.product_id ?? '',
    maxUses: String(coupon.max_uses),
    expiresAt: coupon.expires_at ? new Date(coupon.expires_at).toISOString().slice(0, 16) : '',
    isActive: coupon.is_active,
  }
}

function optionalInt(value: string, label: string): number | null {
  const trimmed = value.trim()
  if (!trimmed) return null
  const parsed = Number(trimmed)
  if (!Number.isInteger(parsed) || parsed < 0) throw new Error(`${label}: введите целое число`)
  return parsed
}

function optionalFloat(value: string, label: string): number {
  const trimmed = value.trim()
  if (!trimmed) return 0
  const parsed = Number(trimmed)
  if (!Number.isFinite(parsed) || parsed < 0) throw new Error(`${label}: введите число`)
  return parsed
}

export default function CouponsSection({ canManage }: { canManage: boolean }) {
  const { data, error, loading, reload } = useApi<Coupon[]>('/api/v1/admin/coupons')
  const products = useApi<Product[]>('/api/v1/admin/products')
  const { toast, notify, hideToast, busy, run } = useAdminActions()
  const [editing, setEditing] = useState<Coupon | null>(null)
  const [form, setForm] = useState<CouponForm>(emptyForm)
  const [modalOpen, setModalOpen] = useState(false)
  const [deactivating, setDeactivating] = useState<Coupon | null>(null)

  const plans = (products.data ?? []).filter((product) => product.kind === 'subscription')

  function closeModal(): void {
    setModalOpen(false)
    setEditing(null)
  }

  function openCreate(): void {
    setEditing(null)
    setForm(emptyForm())
    setModalOpen(true)
  }

  function openEdit(coupon: Coupon): void {
    setEditing(coupon)
    setForm(formFromCoupon(coupon))
    setModalOpen(true)
  }

  function update<K extends keyof CouponForm>(key: K, value: CouponForm[K]): void {
    setForm((current) => ({ ...current, [key]: value }))
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    try {
      const bonusNeurons = optionalFloat(form.bonusNeurons, 'Бонус Neurons')
      const trialDays = optionalInt(form.trialDays, 'Пробный период')
      const maxUses = optionalInt(form.maxUses, 'Лимит использований')
      if (bonusNeurons <= 0 && !trialDays) {
        throw new Error('Укажите бонус Neurons или пробный период')
      }
      if (trialDays && !form.productId) {
        throw new Error('Для пробного периода выберите тариф подписки')
      }
      if (maxUses === null || maxUses < 1) {
        throw new Error('Лимит использований должен быть не меньше 1')
      }

      const body: Record<string, unknown> = {
        code: form.code.trim(),
        title: form.title.trim(),
        description: form.description,
        bonus_neurons: bonusNeurons,
        trial_days: trialDays,
        product_id: form.productId || null,
        max_uses: maxUses,
        expires_at: form.expiresAt ? new Date(form.expiresAt).toISOString() : null,
        is_active: form.isActive,
      }

      const result = await run<Coupon>(
        editing ? `/api/v1/admin/coupons/${editing.id}` : '/api/v1/admin/coupons',
        { method: editing ? 'PATCH' : 'POST', body },
      )
      if (result) {
        notify(editing ? 'Промокод обновлён' : 'Промокод создан')
        closeModal()
        reload()
      }
    } catch (validationError) {
      notify(validationError instanceof Error ? validationError.message : 'Проверьте поля формы')
    }
  }

  async function handleDeactivate(): Promise<void> {
    if (!deactivating) return
    const result = await run<{ ok: boolean }>(`/api/v1/admin/coupons/${deactivating.id}`, {
      method: 'DELETE',
    })
    if (result) {
      notify('Промокод отключён')
      setDeactivating(null)
      reload()
    }
  }

  return (
    <>
      <PageHeader
        title="Промокоды"
        subtitle="Бонусы Neurons и пробные подписки для пользователей."
        action={
          canManage ? (
            <button type="button" className="btn-primary" onClick={openCreate}>
              Новый промокод
            </button>
          ) : undefined
        }
      />

      <section className="card p-5">
        <DataState loading={loading} error={error} onRetry={reload} empty={!data?.length}>
          {data && (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Код</th>
                    <th>Эффект</th>
                    <th>Использования</th>
                    <th>До</th>
                    <th>Статус</th>
                    <th>Действия</th>
                  </tr>
                </thead>
                <tbody>
                  {data.map((coupon) => (
                    <tr key={coupon.id}>
                      <td>
                        <p className="font-medium">{coupon.code}</p>
                        <p className="hint">{coupon.title}</p>
                      </td>
                      <td className="text-xs text-ink-600">
                        {coupon.bonus_neurons > 0 && <span className="block">{neurons(coupon.bonus_neurons)}</span>}
                        {coupon.trial_days && (
                          <span className="block">
                            {coupon.trial_days} {plural(coupon.trial_days, ['день', 'дня', 'дней'])} {coupon.product_title ?? 'подписки'}
                          </span>
                        )}
                      </td>
                      <td className="whitespace-nowrap">
                        {coupon.used_count} / {coupon.max_uses}
                      </td>
                      <td className="whitespace-nowrap">{date(coupon.expires_at)}</td>
                      <td>
                        <span className={coupon.is_active ? 'badge badge-green' : 'badge badge-neutral'}>
                          {coupon.is_active ? 'Активен' : 'Отключён'}
                        </span>
                      </td>
                      <td>
                        {canManage && coupon.is_active ? (
                          <RowActions>
                            <button type="button" className="btn-ghost btn-sm" onClick={() => openEdit(coupon)}>
                              Изменить
                            </button>
                            <button type="button" className="btn-danger btn-sm" onClick={() => setDeactivating(coupon)}>
                              Отключить
                            </button>
                          </RowActions>
                        ) : (
                          <span className="hint">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </DataState>
      </section>

      <Modal open={modalOpen} title={editing ? 'Редактирование промокода' : 'Новый промокод'} onClose={closeModal}>
        <form onSubmit={(event) => void handleSubmit(event)} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Код" hint="Латиницей, цифры, дефис и подчёркивание.">
              <input
                className="input"
                value={form.code}
                onChange={(event) => update('code', event.target.value.toUpperCase())}
                minLength={3}
                maxLength={32}
                required
              />
            </Field>
            <Field label="Название">
              <input
                className="input"
                value={form.title}
                onChange={(event) => update('title', event.target.value)}
                minLength={2}
                maxLength={160}
                required
              />
            </Field>
            <Field label="Бонус Neurons">
              <input
                className="input"
                type="number"
                min={0}
                step="0.1"
                value={form.bonusNeurons}
                onChange={(event) => update('bonusNeurons', event.target.value)}
              />
            </Field>
            <Field label="Лимит использований">
              <input
                className="input"
                type="number"
                min={1}
                value={form.maxUses}
                onChange={(event) => update('maxUses', event.target.value)}
                required
              />
            </Field>
            <Field label="Пробный период, дней" hint="Только вместе с тарифом подписки.">
              <input
                className="input"
                type="number"
                min={1}
                value={form.trialDays}
                onChange={(event) => update('trialDays', event.target.value)}
              />
            </Field>
            <Field label="Тариф для пробного периода">
              <select
                className="select"
                value={form.productId}
                onChange={(event) => update('productId', event.target.value)}
              >
                <option value="">Не выбран</option>
                {plans.map((product) => (
                  <option key={product.id} value={product.id}>{product.title}</option>
                ))}
              </select>
            </Field>
            <Field label="Действует до">
              <input
                className="input"
                type="datetime-local"
                value={form.expiresAt}
                onChange={(event) => update('expiresAt', event.target.value)}
              />
            </Field>
          </div>

          <Field label="Описание">
            <textarea
              className="textarea min-h-[70px]"
              value={form.description}
              onChange={(event) => update('description', event.target.value)}
              maxLength={1000}
            />
          </Field>

          <label className="flex items-center gap-2 text-sm text-ink-800">
            <input
              type="checkbox"
              className="h-4 w-4 accent-ink-900"
              checked={form.isActive}
              onChange={(event) => update('isActive', event.target.checked)}
            />
            Промокод активен
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" className="btn-ghost" onClick={closeModal}>Отмена</button>
            <button type="submit" className="btn-primary" disabled={busy}>
              {busy ? 'Сохраняем…' : 'Сохранить'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(deactivating)} title="Отключить промокод?" onClose={() => setDeactivating(null)}>
        <p className="text-sm text-ink-600">
          Промокод «{deactivating?.code}» больше нельзя будет активировать. История использований сохранится.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" className="btn-ghost" onClick={() => setDeactivating(null)}>Отмена</button>
          <button type="button" className="btn-danger" disabled={busy} onClick={() => void handleDeactivate()}>
            Отключить
          </button>
        </div>
      </Modal>

      <ToastHost message={toast} onClose={hideToast} />
    </>
  )
}
