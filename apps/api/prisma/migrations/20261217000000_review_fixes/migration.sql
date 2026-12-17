-- Outbox: retry with backoff.
ALTER TABLE "OutboxEvent" ADD COLUMN "nextAttemptAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
DROP INDEX IF EXISTS "OutboxEvent_processedAt_createdAt_idx";
CREATE INDEX "OutboxEvent_processedAt_nextAttemptAt_idx" ON "OutboxEvent"("processedAt", "nextAttemptAt");

-- Refresh tokens: rotation families (each existing token is its own family).
ALTER TABLE "RefreshToken" ADD COLUMN "familyId" TEXT;
UPDATE "RefreshToken" SET "familyId" = "id";
ALTER TABLE "RefreshToken" ALTER COLUMN "familyId" SET NOT NULL;
ALTER TABLE "RefreshToken" ADD COLUMN "replacedById" TEXT;
CREATE INDEX "RefreshToken_familyId_idx" ON "RefreshToken"("familyId");

-- Orders: receipt reuse lookup.
CREATE INDEX "Order_receiptUrl_idx" ON "Order"("receiptUrl");
