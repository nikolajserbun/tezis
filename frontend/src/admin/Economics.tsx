import { useState } from 'react'
import { useApi, type Economics } from '../lib/api'
import { PageHeader, StatCard } from '../components/ui'
import { compactMoney, date, money, neurons, plural } from '../lib/format'
import { DataState, FilterTabs, ToastHost, useAdminActions } from './shared'

type Period = '7' | '30' | '90'

const PERIODS: { value: Period; label: string }[] = [
  { value: '7', label: '7 дней' },
  { value: '30', label: '30 дней' },
  { value: '90', label: '90 дней' },
]

function percent(basisPoints: number): string {
  return `${(basisPoints / 100).toFixed(1)}%`
}

export default function EconomicsSection() {
  const [period, setPeriod] = useState<Period>('30')
  const { data, error, loading, reload } = useApi<Economics>(`/api/v1/admin/economics?days=${period}`)
  const { toast, hideToast } = useAdminActions()

  return (
    <>
      <PageHeader
        title="Юнит-экономика"
        subtitle="Выручка, расходы на AI и потребление Neurons по тарифам."
      />

      <FilterTabs value={period} options={PERIODS} onChange={setPeriod} />

      <DataState loading={loading} error={error} onRetry={reload} empty={!data}>
        {data && (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard label="Выручка" value={compactMoney(data.revenue_minor)} accent />
              <StatCard
                label="Маржа"
                value={
                  <span className={data.margin_minor < 0 ? 'text-red-600' : undefined}>
                    {compactMoney(data.margin_minor)}
                  </span>
                }
                hint={`${percent(data.margin_bp)} от выручки`}
              />
              <StatCard
                label="Расход на AI"
                value={compactMoney(data.ai_cost_minor)}
                hint={`${neurons(data.neurons_spent)} использовано`}
              />
              <StatCard
                label="Покупатели"
                value={data.paying_users}
                hint={`Активных пользователей: ${data.active_users}`}
              />
              <StatCard
                label="Выручка за Neuron"
                value={money(Math.round(data.revenue_per_neuron * 100))}
              />
              <StatCard
                label="Себестоимость Neuron"
                value={money(Math.round(data.cost_per_neuron * 100))}
              />
              <StatCard label="Возвраты" value={compactMoney(data.refunds_minor)} />
              <StatCard label="Прочие расходы" value={compactMoney(data.expenses_minor)} />
            </div>

            <section className="card p-5">
              <div className="mb-4 flex items-baseline justify-between gap-3">
                <h2 className="font-display text-lg font-semibold">Экономика по тарифам</h2>
                <span className="hint">За {data.days} {plural(data.days, ['день', 'дня', 'дней'])}</span>
              </div>
              {data.plans.length === 0 ? (
                <p className="hint">Пока нет продаж и запросов за выбранный период.</p>
              ) : (
                <div className="table-wrap">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Тариф</th>
                        <th>Заказы</th>
                        <th>Выручка</th>
                        <th>Neurons</th>
                        <th>AI</th>
                        <th>Маржа</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.plans.map((plan) => (
                        <tr key={plan.plan}>
                          <td className="font-medium">{plan.plan}</td>
                          <td>{plan.orders_count}</td>
                          <td className="whitespace-nowrap">{money(plan.revenue_minor)}</td>
                          <td className="whitespace-nowrap">{neurons(plan.neurons_spent)}</td>
                          <td className="whitespace-nowrap text-red-700">{money(plan.ai_cost_minor)}</td>
                          <td className="whitespace-nowrap">
                            <span className={plan.margin_minor < 0 ? 'text-red-600' : undefined}>
                              {money(plan.margin_minor)}
                            </span>
                            <span className="hint block">{percent(plan.margin_bp)}</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section className="card p-5">
              <h2 className="mb-4 font-display text-lg font-semibold">Динамика</h2>
              {data.daily.length === 0 ? (
                <p className="hint">Нет данных за выбранный период.</p>
              ) : (
                <div className="table-wrap">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>День</th>
                        <th>Выручка</th>
                        <th>AI</th>
                        <th>Neurons</th>
                        <th>Маржа</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.daily.map((point) => (
                        <tr key={point.day}>
                          <td className="whitespace-nowrap">{date(point.day)}</td>
                          <td className="whitespace-nowrap">{money(point.revenue_minor)}</td>
                          <td className="whitespace-nowrap text-red-700">{money(point.ai_cost_minor)}</td>
                          <td className="whitespace-nowrap">{neurons(point.neurons_spent)}</td>
                          <td className="whitespace-nowrap">{money(point.margin_minor)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        )}
      </DataState>

      <ToastHost message={toast} onClose={hideToast} />
    </>
  )
}
