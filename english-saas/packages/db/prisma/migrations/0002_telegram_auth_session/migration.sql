-- Telegram-only onboarding state: the user's answers are kept so the bot FSM
-- and the Mini App screen can resume independently.
ALTER TABLE "Profile" ADD COLUMN IF NOT EXISTS "onboardingStep" TEXT;
ALTER TABLE "Profile" ADD COLUMN IF NOT EXISTS "onboardingDraft" JSONB;

-- Rotating refresh sessions (Tezis-style). Only hashes are stored.
CREATE TABLE IF NOT EXISTS "RefreshSession" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "familyId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "revokedAt" TIMESTAMP(3),
    "lastUsedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "RefreshSession_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "RefreshSession_tokenHash_key" ON "RefreshSession"("tokenHash");
CREATE INDEX IF NOT EXISTS "RefreshSession_familyId_revokedAt_idx" ON "RefreshSession"("familyId", "revokedAt");
CREATE INDEX IF NOT EXISTS "RefreshSession_userId_expiresAt_idx" ON "RefreshSession"("userId", "expiresAt");

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'RefreshSession_userId_fkey'
    ) THEN
        ALTER TABLE "RefreshSession"
            ADD CONSTRAINT "RefreshSession_userId_fkey"
            FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;
