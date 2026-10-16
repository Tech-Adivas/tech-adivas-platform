-- A person's request to have their personal data erased. An administrator reviews it; completing it anonymises the account
-- (see lib/privacy.ts). Records the institute must keep (certificates, invoices, attendance and marks) stay, without the person's details.
CREATE TABLE "data_requests" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL REFERENCES "students"("id"),
	"kind" text NOT NULL,
	"reason" text NOT NULL DEFAULT '',
	"status" text NOT NULL DEFAULT 'open',
	"created" BIGINT NOT NULL,
	"handled_by" text REFERENCES "students"("id"),
	"handled_at" BIGINT,
	"note" text NOT NULL DEFAULT '',
	CONSTRAINT "data_request_kind_check" CHECK("kind" IN ('erasure')),
	CONSTRAINT "data_request_status_check" CHECK("status" IN ('open','completed','declined'))
);
CREATE UNIQUE INDEX "one_open_data_request" ON "data_requests" ("user_id","kind") WHERE "status" = 'open';
