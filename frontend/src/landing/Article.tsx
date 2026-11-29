import { Link } from 'react-router-dom'
import { useSeo } from '../lib/seo'

interface ArticleData {
  path: string
  eyebrow: string
  title: string
  lead: string
  description: string
  blocks: { heading: string; text: string }[]
  bullets: string[]
  next: { path: string; label: string }
}

const ARTICLES: Record<string, ArticleData> = {
  '/content-plan-expert': {
    path: '/content-plan-expert',
    eyebrow: 'Контент-план',
    title: 'Контент-план для эксперта: система вместо вдохновения',
    lead: 'Регулярность важнее идеального поста. Вот как собрать план, который вы реально будете выполнять, — и где помогает AI.',
    description: 'Как составить контент-план эксперту: опоры, рубрики, частота публикаций и подготовка текстов в Тезисе.',
    blocks: [
      {
        heading: 'Начните с трёх опор',
        text: 'Выберите три темы, которые повторяются в работе с клиентами: типичная проблема, разбор кейса и мнение эксперта. Из них легко собрать рубрики на месяц вперёд.',
      },
      {
        heading: 'Зафиксируйте формат',
        text: 'Для каждой рубрики определите длину, площадку и призыв к действию. Один и тот же смысл можно превратить в пост, сценарий Reels и письмо — вручную это долго.',
      },
      {
        heading: 'Планируйте недели, а не год',
        text: 'Цикл на 7 дней с тремя публикациями выдерживать реальнее, чем амбициозный план на 90 дней. Тезис подскажет темы и подготовит черновики с учётом вашего профиля бренда.',
      },
    ],
    bullets: [
      'опросы и вопросы подписчиков как источник тем;',
      'готовый профиль бренда: ниша, аудитория, тон и табу;',
      'адаптация одного смысла под несколько площадок;',
      'еженедельный ритм вместо разовых рывков.',
    ],
    next: { path: '/reels-scripts', label: 'Далее: сценарии Reels' },
  },
  '/reels-scripts': {
    path: '/reels-scripts',
    eyebrow: 'Reels',
    title: 'Сценарии Reels для эксперта: структура, которая держит внимание',
    lead: 'Короткое видео не требует съёмочной группы. Нужен чёткий сценарий: крючок, польза, доказательство и один призыв.',
    description: 'Как писать сценарии Reels эксперту: крючок, структура, длительность и автоматическая подготовка идей в Тезисе.',
    blocks: [
      {
        heading: 'Первые две секунды решают',
        text: 'Начните с конкретной боли или спорного утверждения из вашей ниши. Общая фраза «привет, сегодня поговорим» почти всегда проигрывает.',
      },
      {
        heading: 'Один ролик — одна мысль',
        text: 'Структура простая: крючок → три шага → пример → призыв. Так сценарий легко снять даже на телефон, а зритель досмотрит до конца.',
      },
      {
        heading: 'Переиспользуйте текст',
        text: 'Тот же сценарий можно превратить в пост и в пункт контент-плана. В Тезисе это делается в несколько кликов с сохранением вашего тона.',
      },
    ],
    bullets: [
      'список крючков под вашу аудиторию;',
      'короткие сценарии с таймкодами;',
      'варианты призывов без давления;',
      'идеи для серии роликов, а не одного раз.',
    ],
    next: { path: '/ai-content-studio', label: 'Далее: AI-контент-студия' },
  },
  '/ai-content-studio': {
    path: '/ai-content-studio',
    eyebrow: 'AI-студия',
    title: 'AI-контент-студия внутри Telegram',
    lead: 'Тезис объединяет профиль бренда, генерации, чат с поиском и магазин готовых материалов — в одном Mini App.',
    description: 'AI-контент-студия Тезис: посты, контент-планы, сценарии Reels и чат с источниками прямо в Telegram.',
    blocks: [
      {
        heading: 'Контекст вместо пустого листа',
        text: 'Один раз описываете нишу, аудиторию, тон и табу. Дальше генерации учитывают профиль — не нужно каждый раз объяснять, кто вы.',
      },
      {
        heading: 'Чат с реальными источниками',
        text: 'Когда нужно уточнить факт или собрать аргументы, чат ищет свежие материалы и показывает ссылки. Ответ не подменяется заготовкой.',
      },
      {
        heading: 'Бесплатный старт',
        text: 'На аккаунт сразу доступны 500 Neurons без срока обновления. Дополнительные Neuronы можно получить за приглашение друга или акции.',
      },
    ],
    bullets: [
      'посты, планы и сценарии в одном месте;',
      'Mini App без установки приложения;',
      'промокоды и акции в интерфейсе;',
      'партнёрская программа с бонусом за первого друга.',
    ],
    next: { path: '/content-plan-expert', label: 'Начать: контент-план' },
  },
}

export default function Article({ slug }: { slug: string }) {
  const article = ARTICLES[slug]
  useSeo({
    title: article.title,
    description: article.description,
    path: article.path,
  })

  return (
    <main className="min-h-screen bg-ivory">
      <header className="mx-auto flex max-w-4xl items-center justify-between px-5 py-6">
        <Link className="font-display text-xl font-semibold tracking-tight" to="/">
          Тезис
        </Link>
        <nav className="flex items-center gap-2 text-sm">
          <Link className="btn-ghost btn-sm" to="/promo">Акции</Link>
          <Link className="btn-primary btn-sm" to="/app">Открыть студию</Link>
        </nav>
      </header>

      <article className="mx-auto max-w-4xl px-5 pb-16 pt-6">
        <p className="label text-gold-600">{article.eyebrow}</p>
        <h1 className="mt-3 font-display text-4xl font-semibold leading-tight text-ink-900 sm:text-5xl">
          {article.title}
        </h1>
        <p className="mt-5 max-w-2xl text-base leading-relaxed text-ink-600 sm:text-lg">
          {article.lead}
        </p>

        <div className="mt-10 space-y-8">
          {article.blocks.map((block) => (
            <section key={block.heading}>
              <h2 className="font-display text-2xl font-semibold text-ink-900">
                {block.heading}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-ink-600 sm:text-base">
                {block.text}
              </p>
            </section>
          ))}
        </div>

        <section className="card mt-10 p-6">
          <h2 className="font-display text-xl font-semibold">Что пригодится в работе</h2>
          <ul className="mt-3 space-y-2 text-sm text-ink-600">
            {article.bullets.map((item) => (
              <li key={item}>• {item}</li>
            ))}
          </ul>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link className="btn-primary" to="/app">Попробовать в Telegram</Link>
            <Link className="btn-ghost" to={article.next.path}>{article.next.label}</Link>
          </div>
        </section>

        <nav className="mt-10 flex flex-wrap gap-4 border-t border-ink-100 pt-6 text-sm">
          <Link className="text-gold-700 underline decoration-gold-300 underline-offset-4" to="/content-plan-expert">
            Контент-план
          </Link>
          <Link className="text-gold-700 underline decoration-gold-300 underline-offset-4" to="/reels-scripts">
            Сценарии Reels
          </Link>
          <Link className="text-gold-700 underline decoration-gold-300 underline-offset-4" to="/ai-content-studio">
            AI-студия
          </Link>
          <Link className="text-gold-700 underline decoration-gold-300 underline-offset-4" to="/">
            На главную
          </Link>
        </nav>
      </article>
    </main>
  )
}
