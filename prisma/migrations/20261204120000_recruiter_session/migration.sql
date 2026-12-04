-- Additive registry only; existing JWTs and candidate sessions are unchanged.
CREATE TABLE "RecruiterSession" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "tokenHash" CHAR(64) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "revokedAt" TIMESTAMP(3),
  CONSTRAINT "RecruiterSession_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "RecruiterSession_tokenHash_format" CHECK ("tokenHash" ~ '^[0-9a-f]{64}$'),
  CONSTRAINT "RecruiterSession_expiry_check" CHECK ("expiresAt" > "createdAt"),
  CONSTRAINT "RecruiterSession_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "RecruiterSession_tokenHash_key" ON "RecruiterSession"("tokenHash");
CREATE INDEX "RecruiterSession_userId_revokedAt_expiresAt_idx" ON "RecruiterSession"("userId", "revokedAt", "expiresAt");
CREATE INDEX "RecruiterSession_expiresAt_idx" ON "RecruiterSession"("expiresAt");
