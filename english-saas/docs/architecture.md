# Architecture

## Product decisions

- **New project:** `english-saas/` inside workspace; existing `Tezis` untouched.
- **Market:** RU/CIS, RUB, Russian UI.
- **MVP learning:** structured lessons + AI tutor + speech/pronunciation.
- **Primary entry:** Web-first; Telegram bot and Mini App are companion clients.
- **Stack:** Next.js TypeScript monorepo, PostgreSQL + Prisma, Redis + BullMQ, grammY.

## Hard-to-change foundations

### 1. Identity and access
- Single `User` record. Web auth and Telegram identity map to the same user.
- Telegram Mini App auth uses server-side `initData` HMAC-SHA256 validation only. Client data is never trusted.
- Account linking uses short-lived one-time tokens; linking conflicts require explicit resolution.
- RBAC roles: `OWNER`, `ADMIN`, `CONTENT_MANAGER`, `SUPPORT`, `STUDENT`.

### 2. Billing and entitlements
- Payment providers are adapters: `YooKassaProvider`, `TelegramStarsProvider`.
- Webhooks are idempotent by unique provider event id + persisted `WebhookEvent`.
- Access is granted by `Entitlement`, not by raw payment row. Subscription/payment events activate or revoke entitlements.
- All money amounts stored as integer minor units (`amountMinor`, RUB kopeks) and currency code.

### 3. Learning content model
- Content hierarchy: `Course -> Module -> Lesson -> Exercise`.
- Exercises have stable metadata + flexible `payload` JSON validated by Zod schemas per exercise type.
- MVP types: `single_choice`, `multiple_choice`, `fill_gap`, `matching`, `listening`, `ordering`, `speaking_prompt`.
- Attempts and progress are immutable/event-like where practical; lesson progress is derived/cached carefully.

### 4. AI and speech
- Provider abstraction: `LlmProvider`, `SttProvider`, `PronunciationAssessmentProvider`.
- AI tutor receives constrained context: profile, lesson, recent mistakes, policy. Usage is metered per user/plan.
- Speech flow: audio upload -> STT -> assessment -> LLM feedback -> stored `SpeechSubmission`/`SpeechAssessment`.
- Sensitive data (audio, transcripts, chats) has retention policy, access controls, and audit logging.

### 5. Operations
- BullMQ jobs for reminders, subscription expiry, webhook retries, AI/speech async processing.
- Audit log for admin and billing-sensitive actions.
- Observability: structured logs, Sentry, job metrics, webhook event log.

## Domain boundaries

- `apps/web`: UI + route handlers/server actions; no direct provider SDK logic outside adapters.
- `apps/bot`: Telegram commands/notifications; calls domain services/API.
- `apps/worker`: async jobs; idempotent handlers.
- `packages/db`: Prisma schema, migrations, seed.
- `packages/shared`: Zod schemas, domain types, RBAC, plan limits.
- `packages/integrations`: external provider adapters.

## MVP implementation order

1. Foundation: monorepo, Docker, env, Prisma, auth/RBAC, shared schemas.
2. Learning core: CMS + learner lesson flow + progress.
3. Billing: plans, YooKassa/Stars adapters, webhook idempotency, entitlements.
4. Telegram: bot, account linking, Mini App initData auth.
5. AI tutor: chat context, quotas, moderation/safety.
6. Speech: recording/upload, STT, pronunciation assessment, feedback.
7. Hardening: tests, rate limits, backups, monitoring, legal pages.
