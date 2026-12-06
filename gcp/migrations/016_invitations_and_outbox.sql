-- Account invitations (unique, expiring, single-use setup links) and a reliable e-mail outbox with delivery status.
ALTER TABLE "password_resets" ADD COLUMN "purpose" text NOT NULL DEFAULT 'reset';
ALTER TABLE "password_resets" ADD CONSTRAINT "reset_purpose_check" CHECK("purpose" IN ('reset','invite'));
ALTER TABLE "students" ADD COLUMN "invited_at" BIGINT;
ALTER TABLE "students" ADD COLUMN "activated_at" BIGINT;

-- Every outgoing message is stored first, then sent. A provider failure never loses the message or the data that caused it;
-- the scheduled job retries, and the row records what happened.
CREATE TABLE "email_outbox" (
	"id" text PRIMARY KEY NOT NULL,
	"kind" text NOT NULL,
	"to_email" text NOT NULL,
	"subject" text NOT NULL,
	"body" text NOT NULL,
	"dedupe_key" text,
	"status" text NOT NULL DEFAULT 'pending' CHECK("status" IN ('pending','sent','failed','skipped')),
	"attempts" BIGINT NOT NULL DEFAULT 0,
	"last_error" text NOT NULL DEFAULT '',
	"created" BIGINT NOT NULL,
	"sent_at" BIGINT
);
CREATE INDEX "outbox_pending_index" ON "email_outbox" ("created") WHERE "status" = 'pending';
CREATE UNIQUE INDEX "outbox_dedupe" ON "email_outbox" ("dedupe_key") WHERE "dedupe_key" IS NOT NULL;
