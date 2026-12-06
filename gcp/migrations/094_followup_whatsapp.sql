-- Automatic WhatsApp capture for the Follow-up Control Centre. Each inbound message is recorded once (by WhatsApp's own message id) so a repeated delivery changes nothing.
-- Only the text (shortened) and the sender's number and profile name are kept; no media, no location, no contact cards.
CREATE TABLE IF NOT EXISTS "fc_wa_messages" (
	"wamid" text PRIMARY KEY NOT NULL,
	"enquiry_id" text REFERENCES "fc_enquiries"("id"),
	"track" text NOT NULL,
	"number_id" text NOT NULL DEFAULT '',
	"kind" text NOT NULL DEFAULT 'text',
	"created" BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS "fc_wa_message_time" ON "fc_wa_messages" ("created");
ALTER TABLE "fc_enquiries" ADD COLUMN IF NOT EXISTS "needs_reply" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "fc_enquiries" ADD COLUMN IF NOT EXISTS "last_inbound_at" BIGINT;
CREATE INDEX IF NOT EXISTS "fc_enquiry_reply" ON "fc_enquiries" ("track") WHERE "needs_reply" = 1;
