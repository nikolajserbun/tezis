import { useState, type FormEvent } from 'react'
import { useApi, type Coupon, type Promotion } from '../lib/api'
import { Field, Modal, PageHeader } from '../components/ui'
import { date } from '../lib/format'
import { DataState, RowActions, ToastHost, useAdminActions } from './shared'

interface PromotionForm {
  title: string
  badge: string
  description: string
  ctaLabel: string
  ctaUrl: string
  couponCode: string
  startsAt: string
  endsAt: string
  sortOrder: string
  isActive: boolean
}

function toLocalInput(value: string | null): string {
  if (!value) return ''
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return ''
  return new Date(parsed.getTime() - parsed.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 16)
}

function emptyForm(): PromotionForm {
  return {
    title: '',
    badge: '',
    description: '',
    ctaLabel: '',
    ctaUrl: '',
    couponCode: '',
    startsAt: '',
    endsAt: '',
    sortOrder: '0',
    isActive: true,
  }
}

function formFromPromotion(promotion: Promotion): PromotionForm {
  return {
    title: promotion.title,
    badge: promotion.badge,
    description: promotion.description,
    ctaLabel: promotion.cta_label,
    ctaUrl: promotion.cta_url ?? '',
    couponCode: promotion.coupon_code ?? '',
    startsAt: toLocalInput(promotion.starts_at),
    endsAt: toLocalInput(promotion.ends_at),
    sortOrder: String(promotion.sort_order),
    isActive: promotion.is_active,
  }
}

function optionalDate(value: string, label: string): string | null {
  if (!value) return null
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) throw new Error(`${label}: неверная дата`)
  return parsed.toISOString()
}

export default function PromotionsSection({ canManage }: { canManage: boolean }) {
  const { data, error, loading, reload } = useApi<Promotion[]>('/api/v1/admin/promotions')
  const coupons = useApi<Coupon[]>('/api/v1/admin/coupons')
  const { toast, notify, hideToast, busy, run } = useAdminActions()
  const [editing, setEditing] = useState<Promotion | null>(null)
  const [form, setForm] = useState<PromotionForm>(emptyForm)
  const [modalOpen, setModalOpen] = useState(false)
  const [deactivating, setDeactivating] = useState<Promotion | null>(null)

  function closeModal(): void {
    setModalOpen(false)
    setEditing(null)
  }

  function openCreate(): void {
    setEditing(null)
    setForm(emptyForm())
    setModalOpen(true)
  }

  function openEdit(promotion: Promotion): void {
    setEditing(promotion)
    setForm(formFromPromotion(promotion))
    setModalOpen(true)
  }

  function update<K extends keyof PromotionForm>(key: K, value: PromotionForm[K]): void {
    setForm((current) => ({ ...current, [key]: value }))
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    try {
      const sortOrder = Number(form.sortOrder)
      if (!Number.isInteger(sortOrder)) throw new Error('Порядок: введите целое число')
      const startsAt = optionalDate(form.startsAt, 'Начало')
      const endsAt = optionalDate(form.endsAt, 'Окончание')
      if (startsAt && endsAt && endsAt <= startsAt) {
        throw new Error('Окончание должно быть позже начала')
      }
      const ctaUrl = form.ctaUrl.trim()
      if (ctaUrl && !ctaUrl.startsWith('/') && !ctaUrl.startsWith('https://')) {
        throw new Error('Ссылка должна быть внутренним путём или HTTPS-адресом')
      }

      const body: Record<string, unknown> = {
        title: form.title.trim(),
        badge: form.badge.trim(),
        description: form.description,
        cta_label: form.ctaLabel.trim(),
        cta_url: ctaUrl || null,
        coupon_code: form.couponCode || null,
        starts_at: startsAt,
        ends_at: endsAt,
        sort_order: sortOrder,
        is_active: form.isActive,
      }
      const result = await run<Promotion>(
        editing ? `/api/v1/admin/promotions/${editing.id}` : '/api/v1/admin/promotions',
        { method: editing ? 'PATCH' : 'POST', body },
      )
      if (result) {
        notify(editing ? 'Акция обновлена' : 'Акция создана')
        closeModal()
        reload()
      }
    } catch (validationError) {
      notify(validationError instanceof Error ? validationError.message : 'Проверьте поля формы')
    }
  }

  async function handleDeactivate(): Promise<void> {
    if (!deactivating) return
    const result = await run<{ ok: boolean }>(`/api/v1/admin/promotions/${deactivating.id}`, {
      method: 'DELETE',
    })
    if (result) {
      notify('Акция отключена')
      setDeactivating(null)
      reload()
    }
  }

  return (
    <>
      <PageHeader
        title="Акции"
        subtitle="Отображаются на главной сайта и в Mini App. Первой идёт акция с меньшим порядком."
        action={
          canManage ? (
            <button type="button" className="btn-primary" onClick={openCreate}>
              Новая акция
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
                    <th>Акция</th>
                    <th>Период</th>
                    <th>Купон</th>
                    <th>Порядок</th>
                    <th>Статус</th>
                    <th>Действия</th>
                  </tr>
                </thead>
                <tbody>
                  {data.map((promotion) => (
                    <tr key={promotion.id}>
                      <td>
                        <p className="font-medium">{promotion.title}</p>
                        <p className="hint">{promotion.badge || 'Без бейджа'}</p>
                      </td>
                      <td className="whitespace-nowrap text-xs text-ink-600">
                        {promotion.starts_at || promotion.ends_at
                          ? `${promotion.starts_at ? date(promotion.starts_at) : 'с начала'} — ${
                              promotion.ends_at ? date(promotion.ends_at) : 'без срока'
                            }`
                          : 'Всегда'}
                      </td>
                      <td className="whitespace-nowrap">{promotion.coupon_code ?? '—'}</td>
                      <td>{promotion.sort_order}</td>
                      <td>
                        <span
                          className={promotion.is_active ? 'badge badge-green' : 'badge badge-neutral'}
                        >
                          {promotion.is_active ? 'Видна' : 'Отключена'}
                        </span>
                      </td>
                      <td>
                        {canManage && promotion.is_active ? (
                          <RowActions>
                            <button
                              type="button"
                              className="btn-ghost btn-sm"
                              onClick={() => openEdit(promotion)}
                            >
                              Изменить
                            </button>
                            <button
                              type="button"
                              className="btn-danger btn-sm"
                              onClick={() => setDeactivating(promotion)}
                            >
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

      <Modal
        open={modalOpen}
        title={editing ? 'Редактирование акции' : 'Новая акция'}
        onClose={closeModal}
      >
        <form onSubmit={(event) => void handleSubmit(event)} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Заголовок">
              <input
                className="input"
                value={form.title}
                onChange={(event) => update('title', event.target.value)}
                minLength={2}
                maxLength={120}
                required
              />
            </Field>
            <Field label="Бейдж" hint="Например: −20%, Новое, Только неделя.">
              <input
                className="input"
                value={form.badge}
                onChange={(event) => update('badge', event.target.value)}
                maxLength={40}
              />
            </Field>
            <Field label="Порядок">
              <input
                className="input"
                type="number"
                value={form.sortOrder}
                onChange={(event) => update('sortOrder', event.target.value)}
                required
              />
            </Field>
            <Field label="Купон" hint="Кнопка в Mini App активирует его сразу.">
              <select
                className="select"
                value={form.couponCode}
                onChange={(event) => update('couponCode', event.target.value)}
              >
                <option value="">Без купона</option>
                {(coupons.data ?? []).map((coupon) => (
                  <option key={coupon.id} value={coupon.code}>
                    {coupon.code} — {coupon.title}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Начало показа">
              <input
                className="input"
                type="datetime-local"
                value={form.startsAt}
                onChange={(event) => update('startsAt', event.target.value)}
              />
            </Field>
            <Field label="Окончание показа">
              <input
                className="input"
                type="datetime-local"
                value={form.endsAt}
                onChange={(event) => update('endsAt', event.target.value)}
              />
            </Field>
            <Field label="Текст кнопки">
              <input
                className="input"
                value={form.ctaLabel}
                onChange={(event) => update('ctaLabel', event.target.value)}
                maxLength={60}
                placeholder="Забрать скидку"
              />
            </Field>
            <Field label="Ссылка кнопки" hint="Внутренний путь или HTTPS-адрес.">
              <input
                className="input"
                value={form.ctaUrl}
                onChange={(event) => update('ctaUrl', event.target.value)}
                maxLength={500}
                placeholder="/app"
              />
            </Field>
          </div>

          <Field label="Описание">
            <textarea
              className="textarea min-h-[80px]"
              value={form.description}
              onChange={(event) => update('description', event.target.value)}
              maxLength={500}
            />
          </Field>

          <label className="flex items-center gap-2 text-sm text-ink-800">
            <input
              type="checkbox"
              className="h-4 w-4 accent-ink-900"
              checked={form.isActive}
              onChange={(event) => update('isActive', event.target.checked)}
            />
            Акция активна
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" className="btn-ghost" onClick={closeModal}>Отмена</button>
            <button type="submit" className="btn-primary" disabled={busy}>
              {busy ? 'Сохраняем…' : 'Сохранить'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(deactivating)} title="Отключить акцию?" onClose={() => setDeactivating(null)}>
        <p className="text-sm text-ink-600">
          Акция «{deactivating?.title}» исчезнет с главной сайта и Mini App.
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
