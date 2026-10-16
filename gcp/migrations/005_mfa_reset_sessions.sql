-- Authentication hardening: TOTP multi-factor secrets, recovery codes, single-use password-reset tokens, session MFA state and idle tracking.

-- Existing sessions are treated as already verified (mfa_ok=1); new logins set it explicitly.
ALTER TABLE "sessions" ADD COLUMN "mfa_ok" BIGINT NOT NULL DEFAULT 1;
ALTER TABLE "sessions" ADD COLUMN "last_seen" BIGINT NOT NULL DEFAULT 0;

CREATE TABLE "mfa_secrets" (
	"user_id" text PRIMARY KEY NOT NULL REFERENCES "students"("id"),
	-- AES-256-GCM ciphertext (iv:tag:data, base64). The key lives in the secret manager, never in the database.
	"secret_enc" text NOT NULL,
	"enabled" BIGINT NOT NULL DEFAULT 0,
	-- Last accepted TOTP time step; a code can be used only once (replay protection).
	"last_step" BIGINT NOT NULL DEFAULT 0,
	"created" BIGINT NOT NULL
);

CREATE TABLE "mfa_recovery" (
	"user_id" text NOT NULL REFERENCES "students"("id"),
	"code_hash" text NOT NULL,
	"used" BIGINT NOT NULL DEFAULT 0,
	PRIMARY KEY("user_id","code_hash")
);

-- Only a hash of the emailed token is stored.
CREATE TABLE "password_resets" (
	"token_hash" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL REFERENCES "students"("id"),
	"expires" BIGINT NOT NULL,
	"used" BIGINT NOT NULL DEFAULT 0,
	"created" BIGINT NOT NULL
);
CREATE INDEX "reset_user_index" ON "password_resets" ("user_id","created");
