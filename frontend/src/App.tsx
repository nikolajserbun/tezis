import { useEffect } from 'react'
import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import AdminApp from './admin/AdminApp'
import MiniApp from './mini/MiniApp'
import Article from './landing/Article'
import Promo from './landing/Promo'
import LoginLink from './landing/LoginLink'
import { useApi, type Promotion } from './lib/api'
import { trackVisit } from './lib/growth'
import { useSeo } from './lib/seo'

function PromotionCta({
  promotion,
  className,
}: {
  promotion: Promotion
  className: string
}) {
  const label = promotion.cta_label || 'Подробнее'
  if (promotion.cta_url?.startsWith('/')) {
    return <Link className={className} to={promotion.cta_url}>{label}</Link>
  }
  if (promotion.cta_url) {
    return (
      <a className={className} href={promotion.cta_url} target="_blank" rel="noreferrer">
        {label}
      </a>
    )
  }
  if (promotion.coupon_code) {
    return <Link className={className} to="/app">{label}</Link>
  }
  return null
}

function PromotionsStrip() {
  const { data } = useApi<Promotion[]>('/api/v1/promotions')
  if (!data?.length) return null

  return (
    <section className="border-y border-ink-100 bg-white/50">
      <div className="mx-auto grid max-w-6xl gap-8 px-5 py-10 lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-12">
        <div>
          <p className="label text-gold-600">Сейчас</p>
          <h2 className="mt-2 font-display text-3xl font-semibold leading-tight text-ink-900">
            Акции
          </h2>
          <p className="hint mt-3 max-w-xs">
            Короткие предложения, которые можно забрать прямо в студии.
          </p>
        </div>
        <div className="divide-y divide-ink-100 lg:border-l lg:border-ink-100 lg:pl-10">
          {data.map((promotion) => (
            <article key={promotion.id} className="py-5 first:pt-0 lg:py-4 lg:first:pt-0">
              <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                {promotion.badge && (
                  <span className="font-display text-sm font-semibold text-gold-600">
                    {promotion.badge}
                  </span>
                )}
                <h3 className="font-display text-xl font-semibold text-ink-900">
                  {promotion.title}
                </h3>
              </div>
              {promotion.description && (
                <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-600">
                  {promotion.description}
                </p>
              )}
              <PromotionCta
                promotion={promotion}
                className="mt-3 inline-block text-sm font-medium text-gold-700 underline decoration-gold-300 underline-offset-4 hover:text-gold-800"
              />
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}

function Landing() {
  const telegram = import.meta.env.VITE_BOT_USERNAME
  useSeo({
    title: 'Тезис — AI-контент-студия для экспертов',
    description:
      'Посты, контент-планы и сценарии Reels для экспертов. Публикуйте регулярно с Тезисом внутри Telegram.',
    path: '/',
  })
  return (
    <main className="min-h-screen bg-ivory">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-6">
        <span className="font-display text-xl font-semibold tracking-tight">Тезис</span>
        <nav className="flex flex-wrap items-center gap-2 text-sm">
          <Link className="btn-ghost btn-sm" to="/content-plan-expert">Разборы</Link>
          <Link className="btn-ghost btn-sm" to="/promo">Акции</Link>
          <Link className="btn-ghost btn-sm" to="/app">Mini App</Link>
          <Link className="btn-primary btn-sm" to="/admin">Админка</Link>
        </nav>
      </header>

      <section className="mx-auto max-w-6xl px-5 pb-10 pt-12 sm:pt-20">
        <p className="mb-4 text-xs font-semibold uppercase tracking-[0.2em] text-gold-600">
          AI-контент-студия для экспертов
        </p>
        <h1 className="max-w-3xl font-display text-4xl font-semibold leading-[1.08] tracking-tight sm:text-6xl">
          Ваши идеи — в тексты, которые читают и сохраняют.
        </h1>
        <p className="mt-6 max-w-2xl text-base leading-relaxed text-ink-600 sm:text-lg">
          Тезис помогает экспертам регулярно публиковать сильный контент: посты, сценарии Reels,
          контент-планы и адаптацию под площадки. Внутри Telegram и без лишних инструментов.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link className="btn-primary" to="/app">Открыть студию</Link>
          <Link className="btn-ghost" to="/promo">Акции и бонусы</Link>
          {telegram && (
            <a className="btn-ghost" href={`https://t.me/${telegram}`} target="_blank" rel="noreferrer">
              Написать боту
            </a>
          )}
        </div>
      </section>

      <PromotionsStrip />

      <section className="mx-auto max-w-6xl px-5 py-14">
        <div className="grid gap-4 sm:grid-cols-3">
          {[
            ['01', 'Профиль бренда', 'Ниша, аудитория, тон и табу — один раз, и генерации учитывают контекст.'],
            ['02', 'Генерации', 'Посты, планы, сценарии и работа с возражениями в лимитах вашего тарифа.'],
            ['03', 'Клуб и магазин', 'Цифровые продукты, закрытое сообщество и партнёрская программа.'],
          ].map(([num, title, text]) => (
            <div key={num} className="card p-6">
              <p className="font-display text-sm text-gold-600">{num}</p>
              <h2 className="mt-3 font-display text-xl font-semibold">{title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-ink-600">{text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="border-t border-ink-100">
        <div className="mx-auto max-w-6xl px-5 py-14">
          <p className="label text-gold-600">Разборы</p>
          <h2 className="mt-2 font-display text-3xl font-semibold">Как публиковать регулярно</h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            {[
              ['/content-plan-expert', 'Контент-план эксперта', 'Три опоры, рубрики и ритм на неделю.'],
              ['/reels-scripts', 'Сценарии Reels', 'Крючок, польза и один призыв к действию.'],
              ['/ai-content-studio', 'AI-контент-студия', 'Профиль бренда, генерации и чат с источниками.'],
            ].map(([path, title, text]) => (
              <Link key={path} to={path} className="card p-6 transition-colors hover:border-gold-400">
                <h3 className="font-display text-lg font-semibold">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-600">{text}</p>
                <span className="mt-4 inline-block text-sm font-medium text-gold-700">Читать →</span>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </main>
  )
}

export default function App() {
  const location = useLocation()
  useEffect(() => {
    const path = location.pathname
    if (!path.startsWith('/app') && !path.startsWith('/admin')) void trackVisit()
  }, [location.pathname])

  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/promo" element={<Promo />} />
      <Route path="/login" element={<LoginLink />} />
      <Route path="/content-plan-expert" element={<Article slug="/content-plan-expert" />} />
      <Route path="/reels-scripts" element={<Article slug="/reels-scripts" />} />
      <Route path="/ai-content-studio" element={<Article slug="/ai-content-studio" />} />
      <Route path="/app/*" element={<MiniApp />} />
      <Route path="/admin/*" element={<AdminApp />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
