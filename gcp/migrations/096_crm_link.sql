-- Link to the independent Adivas CRM (crm.techadivas.com). Inert until CRM_LINK_URL and the two secrets are set.
-- Outbox: messages for the CRM are written here first and sent by the hourly job with retries. Seen: ids of CRM messages already handled (replay and retry safety).
-- Published: what was last sent for each website lead, so a repeat submission or an owner change is sent again and nothing is sent twice for no reason.
CREATE TABLE IF NOT EXISTS "crm_link_outbox" (
	"id" text PRIMARY KEY NOT NULL, "type" text NOT NULL, "payload" text NOT NULL,
	"state" text NOT NULL DEFAULT 'pending', "attempts" INTEGER NOT NULL DEFAULT 0, "next_try" BIGINT NOT NULL,
	"last_error" text NOT NULL DEFAULT '', "created" BIGINT NOT NULL, "sent_at" BIGINT,
	CONSTRAINT "crm_outbox_state_check" CHECK ("state" IN ('pending','sent','dead'))
);
CREATE INDEX IF NOT EXISTS "crm_outbox_due" ON "crm_link_outbox" ("next_try") WHERE "state" = 'pending';
CREATE TABLE IF NOT EXISTS "crm_link_seen" ("msg_id" text PRIMARY KEY NOT NULL, "type" text NOT NULL, "received" BIGINT NOT NULL);
CREATE TABLE IF NOT EXISTS "crm_link_published" ("lead_id" text PRIMARY KEY NOT NULL REFERENCES "leads"("id"), "msg_len" INTEGER NOT NULL DEFAULT 0, "published" BIGINT NOT NULL);
