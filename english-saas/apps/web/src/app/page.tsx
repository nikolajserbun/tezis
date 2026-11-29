import Link from "next/link";

const features = [
  ["Структурированные уроки", "Курсы, модули, упражнения и отслеживание прогресса."],
  ["AI-репетитор", "Чат по урокам и практика с контекстом уровня ученика."],
  ["Речь и произношение", "Запись голоса, распознавание и понятная обратная связь."],
  ["Telegram + Mini App", "Напоминания, быстрые задания и мобильный сценарий внутри Telegram."],
];

export default function HomePage() {
  return (
    <main className="mx-auto max-w-6xl px-6 py-16">
      <div className="rounded-3xl bg-white p-10 shadow-sm ring-1 ring-slate-200">
        <p className="text-sm font-semibold uppercase tracking-wide text-brand-700">SaaS для изучения английского</p>
        <h1 className="mt-4 max-w-3xl text-4xl font-bold tracking-tight text-slate-900 sm:text-6xl">
          Учите английский через уроки, AI-практику и речь
        </h1>
        <p className="mt-6 max-w-2xl text-lg text-slate-600">
          Web-first платформа для РФ/СНГ: сайт, админ-панель, Telegram-бот и Mini App. Единый аккаунт, подписка, прогресс и AI-обратная связь.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/app" className="rounded-xl bg-brand-700 px-5 py-3 text-sm font-semibold text-white no-underline hover:bg-brand-900">
            Открыть кабинет
          </Link>
          <Link href="/admin" className="rounded-xl border border-slate-300 px-5 py-3 text-sm font-semibold text-slate-800 no-underline hover:bg-slate-50">
            Админ-панель
          </Link>
          <Link href="/miniapp" className="rounded-xl border border-slate-300 px-5 py-3 text-sm font-semibold text-slate-800 no-underline hover:bg-slate-50">
            Mini App
          </Link>
        </div>
      </div>

      <section className="mt-12 grid gap-4 sm:grid-cols-2">
        {features.map(([title, text]) => (
          <div key={title} className="rounded-2xl bg-white p-6 ring-1 ring-slate-200">
            <h2 className="text-lg font-semibold">{title}</h2>
            <p className="mt-2 text-sm text-slate-600">{text}</p>
          </div>
        ))}
      </section>
    </main>
  );
}
