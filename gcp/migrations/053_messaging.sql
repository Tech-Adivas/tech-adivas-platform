-- SMS and WhatsApp reminders. Switched off by default (MESSAGING_ENABLED must be "1" and a provider configured); a person receives nothing until they opt in.
CREATE TABLE IF NOT EXISTS "message_prefs" (
	"student_id" text PRIMARY KEY NOT NULL REFERENCES "students"("id"),
	"sms" BIGINT NOT NULL DEFAULT 0,
	"whatsapp" BIGINT NOT NULL DEFAULT 0,
	"phone" text NOT NULL DEFAULT '',          -- the number the person confirmed, as 10 digits; a changed profile number needs a new opt-in
	"consented_at" BIGINT,
	"updated" BIGINT NOT NULL
);
CREATE TABLE IF NOT EXISTS "message_outbox" (
	"id" text PRIMARY KEY NOT NULL,
	"student_id" text NOT NULL REFERENCES "students"("id"),
	"channel" text NOT NULL,
	"template" text NOT NULL,
	"params" text NOT NULL DEFAULT '[]',
	"dedupe_key" text NOT NULL,
	"status" text NOT NULL DEFAULT 'pending',
	"attempts" BIGINT NOT NULL DEFAULT 0,
	"error" text NOT NULL DEFAULT '',
	"created" BIGINT NOT NULL,
	"expires_at" BIGINT NOT NULL,              -- a reminder is useless once the class, quiz or deadline it is about has passed
	"sent_at" BIGINT,
	CONSTRAINT "message_channel_check" CHECK("channel" IN ('sms','whatsapp')),
	CONSTRAINT "message_status_check" CHECK("status" IN ('pending','sent','failed','expired'))
);
CREATE UNIQUE INDEX IF NOT EXISTS "message_dedupe_unique" ON "message_outbox" ("student_id","channel","dedupe_key");
CREATE INDEX IF NOT EXISTS "message_pending_index" ON "message_outbox" ("status","created");
CREATE INDEX IF NOT EXISTS "message_student_index" ON "message_outbox" ("student_id","created");
