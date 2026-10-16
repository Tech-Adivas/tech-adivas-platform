-- In-app notifications with optional email delivery. Emails never carry the message body, only a title and a sign-in link.
CREATE TABLE "notifications" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL REFERENCES "students"("id"),
	"kind" text NOT NULL,
	"title" text NOT NULL,
	"body" text NOT NULL DEFAULT '',
	"link" text NOT NULL DEFAULT '',
	"dedupe_key" text,
	"created" BIGINT NOT NULL,
	"read_at" BIGINT,
	"emailed_at" BIGINT,
	"email_attempts" BIGINT NOT NULL DEFAULT 0,
	CONSTRAINT "notification_link_check" CHECK ("link" = '' OR "link" LIKE '/%')
);
CREATE INDEX "notification_user_index" ON "notifications" ("user_id","created" DESC);
CREATE INDEX "notification_unsent_index" ON "notifications" ("created") WHERE "emailed_at" IS NULL AND "email_attempts" < 5;
CREATE UNIQUE INDEX "notification_dedupe" ON "notifications" ("user_id","dedupe_key") WHERE "dedupe_key" IS NOT NULL;

CREATE TABLE "notification_prefs" (
	"user_id" text PRIMARY KEY NOT NULL REFERENCES "students"("id"),
	"email_enabled" BIGINT NOT NULL DEFAULT 1,
	"updated" BIGINT NOT NULL
);
