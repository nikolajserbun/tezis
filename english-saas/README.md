# English SaaS

SaaS-платформа для изучения английского (РФ/СНГ, RU, Web-first): сайт, админ-панель, Telegram-бот и Telegram Mini App.

## Стек

- **Monorepo:** pnpm + Turborepo
- **Web/Admin/Mini App:** Next.js + TypeScript + Tailwind
- **API:** Next.js Route Handlers / Server Actions
- **DB:** PostgreSQL + Prisma
- **Cache/Jobs:** Redis + BullMQ
- **Bot:** grammY
- **Billing:** YooKassa + Telegram Stars (адаптеры, идемпотентные webhooks)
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

## Принципы (hard-to-change)

- Единый `User` для web и Telegram; Telegram `initData` проверяется только на сервере.
- Billing webhooks идемпотентны; доступ выдаёт `Entitlement`, активируемый подтверждённым событием оплаты.
- Контент упражнений хранится в валидируемом JSON payload; типы упражнений расширяемы.
- AI/STT/Pronunciation подключаются через адаптеры, не вшиваются в бизнес-логику.
- Аудио и переписки — чувствительные данные: минимальное хранение, аудит, ограничения доступа.
