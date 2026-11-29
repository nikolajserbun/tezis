# Domain Model

## Identity

- **User**: canonical account. Has role, status, locale, timezone.
- **AuthAccount**: credentials/OAuth/provider identity.
- **TelegramAccount**: Telegram user id, username, linked to User.
- **TelegramLinkToken**: one-time short-lived token for safe account linking.
- **Session**: web/session token metadata.

## Learning

- **Course**: top-level program, level, published state.
- **Module**: ordered group in course.
- **Lesson**: ordered learning unit, content blocks, estimated minutes.
- **Exercise**: typed activity; `payload` JSON validated by Zod by `type`.
- **ExerciseAttempt**: user answer, correctness, score, feedback.
- **LessonProgress**: status, score, completion timestamp.
- **Enrollment**: user-course access/progress anchor.
- **Streak**: daily activity tracking.

## AI / Speech

- **AiConversation**: tutor/chat session, scope (lesson/general/speaking).
- **AiMessage**: role, content, token/usage metadata.
- **AiUsageLedger**: metered usage for quotas/billing.
- **SpeechSubmission**: uploaded audio, prompt, STT transcript.
- **SpeechAssessment**: pronunciation/fluency/accuracy scores, issues, feedback.

## Billing

- **Plan**: code, priceMinor RUB, interval, limits, features.
- **Subscription**: provider, external id, status, period.
- **Payment**: provider, amountMinor, status, external ids.
- **WebhookEvent**: provider event id unique, payload, processing status.
- **Entitlement**: feature/access grant source of truth for gated functionality.

## Ops / Compliance

- **Notification**: Telegram/email/in-app delivery records.
- **AuditLog**: actor, action, target, diff, metadata.
- **JobLog**: background job execution and failures.

## Access rule

A user can access paid learning/AI/speech features only when an active `Entitlement` covers the feature and period. Entitlements are changed only by trusted billing handlers after idempotent webhook/event processing.
