-- Verified contact details for leads from the Skill Challenge and Career Guidance.
-- One row per code sent. A person who enters the right code gets a single-use token (the row id) that the lead form presents once.
CREATE TABLE "contact_verifications" (
	"id" text PRIMARY KEY NOT NULL,
	"channel" text NOT NULL CHECK("channel" IN ('email','phone')),
	"target" text NOT NULL,
	"code_hash" text NOT NULL,
	"expires" BIGINT NOT NULL,
	"attempts" integer NOT NULL DEFAULT 0,
	"created" BIGINT NOT NULL,
	"verified_at" BIGINT NOT NULL DEFAULT 0,
	"consumed" integer NOT NULL DEFAULT 0
);
CREATE INDEX "verification_target_index" ON "contact_verifications" ("channel","target","created");

-- School, college or organisation; and when each contact detail was proven (0 = not verified).
ALTER TABLE "leads" ADD COLUMN "organisation" text NOT NULL DEFAULT '';
ALTER TABLE "leads" ADD COLUMN "email_verified" BIGINT NOT NULL DEFAULT 0;
ALTER TABLE "leads" ADD COLUMN "phone_verified" BIGINT NOT NULL DEFAULT 0;
