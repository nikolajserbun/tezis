# English SaaS

SaaS-платформа для изучения английского (РФ/СНГ, RU, Web-first): сайт, админ-панель, Telegram-бот и Telegram Mini App.

## Стек

- **Monorepo:** pnpm + Turborepo
- **Web/Admin/Mini App:** Next.js + TypeScript + Tailwind
- **API:** Next.js Route Handlers / Server Actions
- **DB:** PostgreSQL + Prisma
- **Cache/Jobs:** Redis + BullMQ
- **Bot:** grammY
- **Billing:** Telegram Stars (YooKassa-адаптер оставлен опционально)
- **AI/Speech:** provider adapters (LLM, STT, pronunciation assessment)

## Быстрый старт

```bash
cp .env.example .env
docker compose up -d
pnpm install
pnpm db:generate
pnpm db:push
pnpm db:seed
pnpm dev
```

## Структура

- `apps/web` — сайт, личный кабинет, админка, Mini App routes
- `apps/bot` — Telegram bot
- `apps/worker` — фоновые задачи BullMQ
- `packages/db` — Prisma schema/migrations/seed
- `packages/shared` — Zod-схемы, типы, RBAC, доменные константы
- `packages/integrations` — адаптеры платежей, AI, STT, Telegram

## Деплой (Vercel + Supabase)

Production: `https://english-saas-ten.vercel.app`. Vercel-проект `english-saas`, Root Directory `english-saas/apps/web`, Node 24.x. Сборка: `pnpm --filter @english-saas/db db:generate && pnpm build`. База — Supabase Postgres (session pooler, `?sslmode=require`), дополнительные файлы исходников из монорепозитория включены (`sourceFilesOutsideRootDirectory`).

Обязательные env в Vercel (Production и Preview): `DATABASE_URL`, `AUTH_SECRET`, `JWT_ISSUER`, `JWT_AUDIENCE`, `WEB_URL`, `AUTH_URL`, `MINIAPP_URL`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_USERNAME`, `TELEGRAM_WEBHOOK_SECRET`, `AI_PROVIDER`, `SPEECH_PROVIDER`, `STT_PROVIDER`, `SPEECH_ASSESSMENT_PROVIDER`, `CRON_SECRET`.

Для реального AI-чата (`AI_PROVIDER=cloudflare` или `openai`) задайте `AI_API_KEY`, `AI_MODEL` и либо `AI_BASE_URL`, либо `CLOUDFLARE_ACCOUNT_ID`. `AI_NEURONS_PER_1K_TOKENS` задаёт оценку расхода, если провайдер не возвращает `usage.neurons`. `GEMINI_API_KEY` не используется. Цены Stars фиксированы: 1 ⭐ = 1,3 ₽, START — 192 ⭐, PRO — 769 ⭐.

Supabase Free приостанавливает проект после 1 недели без активности. Vercel Cron раз в день (`0 6 * * *`) вызывает `/api/cron/ping`, который делает запись в БД и не даёт проекту уснуть. Маршрут защищён `CRON_SECRET` (Vercel автоматически передаёт `Authorization: Bearer $CRON_SECRET`). Надёжнее всего перевести организацию Supabase на Pro: на платных планах проекты не приостанавливаются.

Схема и сид на production применяются вручную:

```bash
DATABASE_URL=... pnpm --filter @english-saas/db exec prisma db push
SEED_OWNER_PASSWORD=... NODE_ENV=production pnpm --filter @english-saas/db db:seed
```

Регистрация Telegram webhook после деплоя:

```bash
WEB_URL=https://english-saas-ten.vercel.app pnpm --filter @english-saas/bot set-webhook
```

Webhook-функция бота: `/api/telegram/webhook` (проверяет `X-Telegram-Bot-Api-Secret-Token`). Аудио на Vercel хранится как data URL в БД до подключения S3/Blob.

## Принципы (hard-to-change)

- Единый `User` для web и Telegram; Telegram `initData` проверяется только на сервере.
- Billing webhooks идемпотентны; доступ выдаёт `Entitlement`, активируемый подтверждённым событием оплаты.
- Контент упражнений хранится в валидируемом JSON payload; типы упражнений расширяемы.
- AI/STT/Pronunciation подключаются через адаптеры, не вшиваются в бизнес-логику.
- Аудио и переписки — чувствительные данные: минимальное хранение, аудит, ограничения доступа.
