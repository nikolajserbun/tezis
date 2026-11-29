import { useEffect, useRef, useState } from 'react'
import { apiRequest, type TokenResponse } from '../lib/api'
import { Spinner } from '../components/ui'
import type { Config } from './types'
import type { TelegramWebAppWindow } from '../mini/types'

export default function Login({
  config,
  onLogin,
}: {
  config: Config | null
  onLogin: (token: string) => Promise<void>
}) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const onLoginRef = useRef(onLogin)
  const bot = config?.bot_username?.trim() ?? ''

  useEffect(() => {
    onLoginRef.current = onLogin
  }, [onLogin])

  useEffect(() => {
    const initData = (window as TelegramWebAppWindow).Telegram?.WebApp?.initData?.trim()
    if (!initData) return
    let disposed = false
    setBusy(true)
    void (async () => {
      try {
        const result = await apiRequest<TokenResponse>('/api/v1/auth/miniapp', {
          method: 'POST',
          body: { init_data: initData },
        })
        if (disposed) return
        if (result.user.role !== 'owner') {
          setError('Доступ к админ-панели есть только у владельца.')
          return
        }
        await onLoginRef.current(result.access_token)
      } catch (err) {
        if (!disposed) {
          setError(err instanceof Error ? err.message : 'Не удалось войти через Telegram')
        }
      } finally {
        if (!disposed) setBusy(false)
      }
    })()
    return () => {
      disposed = true
    }
  }, [])

  if (!config) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-ivory px-4">
        <div className="w-full max-w-md">
          <Spinner label="Загружаем конфигурацию…" />
        </div>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-ivory px-4 py-10">
      <div className="w-full max-w-xl">
        <div className="mb-8 text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-gold-600">
            Панель управления
          </p>
          <h1 className="mt-3 font-display text-4xl font-semibold tracking-tight text-ink-900 sm:text-5xl">
            {config.app_name || 'Тезис'}
          </h1>
          <p className="mt-3 text-sm text-ink-500">
            Вход по одноразовой ссылке из Telegram — без подтверждения в браузере.
          </p>
        </div>

        <section className="card p-7 text-center">
          <h2 className="font-display text-xl font-semibold">Как войти</h2>
          <ol className="mt-4 space-y-3 text-left text-sm leading-relaxed text-ink-600">
            <li>1. Напишите боту команду <code className="rounded bg-ink-50 px-1.5 py-0.5">/login</code>.</li>
            <li>2. Откройте присланную ссылку «Открыть панель управления».</li>
            <li>3. Сессия сохранится в этом браузере на 30 дней.</li>
          </ol>
          {bot ? (
            <a
              className="btn-primary mt-6"
              href={`https://t.me/${bot.replace(/^@/, '')}`}
              target="_blank"
              rel="noreferrer"
            >
              Открыть бот
            </a>
          ) : (
            <p className="hint mt-6">Бот для входа не настроен на сервере.</p>
          )}
          {busy && <p className="hint mt-4">Проверяем сессию Telegram…</p>}
          {error && <p className="mt-5 text-sm text-red-700">{error}</p>}
        </section>
      </div>
    </div>
  )
}
