import { useState } from 'react'
import type { Growth, SessionInfo } from '../lib/api'
import { useApi } from '../lib/api'
import { date } from '../lib/format'
import { PageHeader } from '../components/ui'
import { DataState, FilterTabs, StatusPill, ToastHost, useAdminActions } from './shared'

function Metric({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <div className="card p-5">
      <p className="hint">{label}</p>
      <p className="mt-2 font-display text-3xl font-semibold text-ink-900">{value}</p>
      {hint && <p className="hint mt-1">{hint}</p>}
    </div>
  )
}

export default function GrowthSection() {
  const [days, setDays] = useState('30')
  const growth = useApi<Growth>(`/api/v1/admin/growth?days=${days}`, [days])
  const sessions = useApi<SessionInfo[]>('/api/v1/admin/sessions')
  const { toast, notify, hideToast, busy, run } = useAdminActions()

  async function revoke(id: string) {
    const result = await run<{ ok: boolean }>(`/api/v1/admin/sessions/${id}`, {
      method: 'DELETE',
    })
    if (result) {
      notify('Сессия отозвана')
      sessions.reload()
    }
  }

  async function revokeAll() {
    if (!window.confirm('Отозвать все сессии? Владельцу и всем пользователям придётся войти заново.')) return
    const result = await run<{ revoked: number }>('/api/v1/admin/sessions', { method: 'DELETE' })
    if (result) {
      notify(`Отозвано сессий: ${result.revoked}`)
      sessions.reload()
    }
  }

  return (
    <>
      <PageHeader
        title="Рост"
        subtitle="Источники переходов, активации, акции и расписание рассылок. Данные приходят с сайта и из Mini App."
      />

      <FilterTabs
        value={days}
        options={[
          { value: '7', label: '7 дней' },
          { value: '30', label: '30 дней' },
          { value: '90', label: '90 дней' },
        ]}
        onChange={setDays}
      />

      <DataState
        loading={growth.loading}
        error={growth.error}
        onRetry={growth.reload}
        empty={false}
      >
        {growth.data && (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Metric label="Переходов с сайта" value={growth.data.visits} hint="первый визит браузера" />
              <Metric label="Активировалось" value={growth.data.activations} hint="вошло в аккаунт" />
              <Metric
                label="Конверсия"
                value={`${(growth.data.conversion_bp / 100).toFixed(1)}%`}
                hint="активации от переходов"
              />
              <Metric label="Приглашений" value={growth.data.referrals} hint="за выбранный период" />
              <Metric label="Активных акций" value={growth.data.active_promotions} />
              <Metric label="Запланировано рассылок" value={growth.data.scheduled_broadcasts} />
            </div>

            <section className="card mt-6 p-5">
              <h2 className="font-display text-xl font-semibold">Откуда пришли</h2>
              {growth.data.sources.length ? (
                <div className="table-wrap mt-4">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Источник</th>
                        <th>Переходы</th>
                        <th>Активации</th>
                        <th>Конверсия</th>
                      </tr>
                    </thead>
                    <tbody>
                      {growth.data.sources.map((source) => (
                        <tr key={source.source}>
                          <td className="font-medium">{source.source}</td>
                          <td>{source.visits}</td>
                          <td>{source.activations}</td>
                          <td>{(source.conversion_bp / 100).toFixed(1)}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="hint mt-3">
                  Меток пока нет. Добавьте utm_source в ссылку на сайт — данные появятся здесь.
                </p>
              )}
            </section>

            <div className="mt-6 grid gap-6 lg:grid-cols-2">
              <section className="card p-5">
                <h2 className="font-display text-xl font-semibold">Ближайшие рассылки</h2>
                {growth.data.schedule.length ? (
                  <div className="mt-4 space-y-3">
                    {growth.data.schedule.map((item) => (
                      <div key={item.id} className="flex items-center justify-between gap-3 border-b border-ink-100 pb-3 last:border-0 last:pb-0">
                        <div>
                          <p className="text-sm font-medium text-ink-900">{item.title}</p>
                          <p className="hint">{item.scheduled_at ? date(item.scheduled_at, true) : 'Без времени — черновик'}</p>
                        </div>
                        <StatusPill value={item.status} />
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="hint mt-3">Запланированных рассылок нет. Создайте их в разделе «Рассылки».</p>
                )}
              </section>

              <section className="card p-5">
                <h2 className="font-display text-xl font-semibold">Акции сейчас</h2>
                {growth.data.promotions.length ? (
                  <div className="mt-4 space-y-3">
                    {growth.data.promotions.map((item) => (
                      <div key={item.id} className="border-b border-ink-100 pb-3 last:border-0 last:pb-0">
                        <p className="text-sm font-medium text-ink-900">
                          {item.badge && <span className="mr-2 text-gold-600">{item.badge}</span>}
                          {item.title}
                        </p>
                        {item.coupon_code && <p className="hint">Промокод: {item.coupon_code}</p>}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="hint mt-3">Активных акций нет. Создайте их в разделе «Акции».</p>
                )}
              </section>
            </div>
          </>
        )}
      </DataState>

      <section className="card mt-6 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-semibold">Сессии</h2>
            <p className="hint">Вход через Telegram живёт 30 дней. Здесь можно отозвать доступ.</p>
          </div>
          <button type="button" className="btn-ghost btn-sm" disabled={busy} onClick={() => void revokeAll()}>
            Отозвать все
          </button>
        </div>
        <DataState
          loading={sessions.loading}
          error={sessions.error}
          onRetry={sessions.reload}
          empty={!sessions.data?.length}
        >
          {sessions.data && (
            <div className="table-wrap mt-4">
              <table className="table">
                <thead>
                  <tr>
                    <th>Пользователь</th>
                    <th>Создана</th>
                    <th>Использована</th>
                    <th>Истекает</th>
                    <th>Статус</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {sessions.data.map((item) => (
                    <tr key={item.id}>
                      <td className="whitespace-nowrap">
                        <span className="font-medium">{item.user_name}</span>
                        <span className="hint ml-2">{item.user_tg_id}</span>
                      </td>
                      <td className="whitespace-nowrap text-xs">{date(item.created_at, true)}</td>
                      <td className="whitespace-nowrap text-xs">
                        {item.last_used_at ? date(item.last_used_at, true) : '—'}
                      </td>
                      <td className="whitespace-nowrap text-xs">{date(item.expires_at, true)}</td>
                      <td>
                        <span className={item.active ? 'badge badge-green' : 'badge badge-neutral'}>
                          {item.active ? 'Активна' : 'Отозвана'}
                        </span>
                      </td>
                      <td>
                        {item.active && (
                          <button
                            type="button"
                            className="btn-ghost btn-sm"
                            disabled={busy}
                            onClick={() => void revoke(item.id)}
                          >
                            Отозвать
                          </button>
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

      <ToastHost message={toast} onClose={hideToast} />
    </>
  )
}
