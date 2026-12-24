-- Additive only. Sign-in security for platform administrators: linked Google address, two-step codes, sessions and single-use tokens.
CREATE TABLE "admin_security" (
  "user_id" INTEGER PRIMARY KEY REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "google_email" TEXT,
  "google_linked_at" TIMESTAMP(3),
  "totp_secret" TEXT,
  "totp_enabled_at" TIMESTAMP(3),
  "totp_last_step" INTEGER NOT NULL DEFAULT 0,
  "recovery_codes" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "code_failures" INTEGER NOT NULL DEFAULT 0,
  "code_paused_until" TIMESTAMP(3),
  "password_changed_at" TIMESTAMP(3),
  "alerts_seen_at" TIMESTAMP(3)
);

CREATE TABLE "admin_session" (
  "id" TEXT PRIMARY KEY,
  "user_id" INTEGER NOT NULL REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "method" TEXT NOT NULL,
  "device" TEXT,
  "ip_address" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "last_seen_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "confirmed_at" TIMESTAMP(3),
  "confirmed_with" TEXT,
  "revoked_at" TIMESTAMP(3)
);
CREATE INDEX "admin_session_user_id_revoked_at_idx" ON "admin_session"("user_id", "revoked_at");

-- Only a hash of each token is stored.
CREATE TABLE "auth_challenge" (
  "id" SERIAL PRIMARY KEY,
  "token_hash" TEXT NOT NULL,
  "purpose" TEXT NOT NULL,
  "user_id" INTEGER REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "session_id" TEXT,
  "data" JSONB,
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "expires_at" TIMESTAMP(3) NOT NULL,
  "used_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX "auth_challenge_token_hash_key" ON "auth_challenge"("token_hash");
CREATE INDEX "auth_challenge_user_id_purpose_idx" ON "auth_challenge"("user_id", "purpose");
CREATE INDEX "auth_challenge_expires_at_idx" ON "auth_challenge"("expires_at");

ALTER TABLE "refresh_tokens" ADD COLUMN "session_id" TEXT;
CREATE INDEX "refresh_tokens_session_id_idx" ON "refresh_tokens"("session_id");
