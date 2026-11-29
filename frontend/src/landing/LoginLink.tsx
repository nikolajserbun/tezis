import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { apiRequest, setToken, type TokenResponse } from '../lib/api'

export default function LoginLink() {
  const navigate = useNavigate()
  const [message, setMessage] = useState('Проверяем ссылку…')
  const attempted = useRef(false)

  useEffect(() => {
    if (attempted.current) return
    attempted.current = true

    const token = new URLSearchParams(window.location.search).get('token')
    if (!token) {
      setMessage('В ссылке нет токена. Напишите боту /login, чтобы получить новую.')
      return
    }

    void (async () => {
      try {
        const result = await apiRequest<TokenResponse>('/api/v1/auth/login-link', {
          method: 'POST',
          auth: false,
          body: { token },
        })
        setToken(result.access_token)
        setMessage('Готово, открываем админку…')
        window.history.replaceState({}, '', '/admin')
        navigate('/admin', { replace: true })
      } catch (error) {
        setMessage(
          error instanceof Error
            ? `${error.message}. Напишите боту /login, чтобы получить новую ссылку.`
            : 'Не удалось войти. Напишите боту /login.',
        )
      }
    })()
  }, [navigate])

  return (
    <main className="flex min-h-screen items-center justify-center bg-ivory px-5">
      <div className="card w-full max-w-md p-7 text-center">
        <p className="label text-gold-600">Тезис</p>
        <h1 className="mt-3 font-display text-2xl font-semibold text-ink-900">Вход в админку</h1>
        <p className="mt-4 text-sm leading-relaxed text-ink-600">{message}</p>
        <Link className="btn-ghost mt-6" to="/admin">Открыть админку</Link>
      </div>
    </main>
  )
}
