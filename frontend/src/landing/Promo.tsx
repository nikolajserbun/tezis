import { Link } from 'react-router-dom'
import { useApi, type Promotion } from '../lib/api'
import { useSeo } from '../lib/seo'

function PromoCard({ promotion }: { promotion: Promotion }) {
  const label = promotion.cta_label || 'Подробнее'
  const cta = promotion.cta_url?.startsWith('/') ? (
    <Link className="btn-primary btn-sm" to={promotion.cta_url}>{label}</Link>
  ) : promotion.cta_url ? (
    <a className="btn-primary btn-sm" href={promotion.cta_url} target="_blank" rel="noreferrer">
      {label}
    </a>
  ) : (
    <Link className="btn-primary btn-sm" to="/app">{label}</Link>
  )

  return (
    <article className="card p-6">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        {promotion.badge && (
          <span className="font-display text-sm font-semibold text-gold-600">{promotion.badge}</span>
        )}
        <h2 className="font-display text-2xl font-semibold text-ink-900">{promotion.title}</h2>
      </div>
      {promotion.description && (
        <p className="mt-3 text-sm leading-relaxed text-ink-600">{promotion.description}</p>
      )}
      <div className="mt-5 flex flex-wrap items-center gap-3">
        {cta}
        {promotion.coupon_code && (
          <span className="hint">Промокод: <strong>{promotion.coupon_code}</strong></span>
        )}
      </div>
    </article>
  )
}

export default function Promo() {
  useSeo({
    title: 'Акции и промокоды — Тезис',
    description: 'Действующие акции Тезиса: бонусы Neurons, промокоды и приглашения друзей.',
    path: '/promo',
  })
  const { data, error, loading } = useApi<Promotion[]>('/api/v1/promotions')

  return (
    <main className="min-h-screen bg-ivory">
      <header className="mx-auto flex max-w-5xl items-center justify-between px-5 py-6">
        <Link className="font-display text-xl font-semibold tracking-tight" to="/">Тезис</Link>
        <nav className="flex items-center gap-2 text-sm">
          <Link className="btn-ghost btn-sm" to="/content-plan-expert">Разборы</Link>
          <Link className="btn-primary btn-sm" to="/app">Открыть студию</Link>
        </nav>
      </header>

      <section className="mx-auto max-w-5xl px-5 pb-16 pt-6">
        <p className="label text-gold-600">Сейчас</p>
        <h1 className="mt-3 font-display text-4xl font-semibold text-ink-900 sm:text-5xl">
          Акции и бонусы
        </h1>
        <p className="mt-5 max-w-2xl text-base leading-relaxed text-ink-600">
          Предложения действуют в Mini App: откройте студию, чтобы забрать бонус или активировать
          промокод. Новые акции появляются здесь автоматически.
        </p>

        <div className="mt-10 space-y-4">
          {loading && <p className="hint">Загружаем акции…</p>}
          {error && <p className="text-sm text-red-700">{error}</p>}
          {data?.length ? data.map((item) => <PromoCard key={item.id} promotion={item} />) : null}
          {data && !data.length && (
            <p className="hint">Сейчас активных акций нет — загляните позже.</p>
          )}
        </div>

        <section className="card mt-10 p-6">
          <h2 className="font-display text-2xl font-semibold">Пригласите друга</h2>
          <p className="mt-2 text-sm leading-relaxed text-ink-600">
            В профиле Mini App есть ваша персональная ссылка. Когда друг впервые пришлёт запрос
            в студию, вы получите бонус на баланс. Это работает и для сайта: добавьте
            <code className="mx-1 rounded bg-ink-100 px-1">?ref=ВАШ_КОД</code>
            к ссылке на Тезис.
          </p>
          <Link className="btn-primary mt-5" to="/app">Получить свою ссылку</Link>
        </section>
      </section>
    </main>
  )
}
