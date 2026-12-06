-- Enquiry Follow-up Control Centre (staff only). One working record per enquiry for two tracks: Adivas School admissions and Tech Adivas business opportunities.
-- Separate from the public "leads" intake so the live enquiry form and its routing are untouched; a school lead can be copied in, and records can be imported from spreadsheets.
-- No fee or price column exists here on purpose.
CREATE TABLE IF NOT EXISTS "fc_enquiries" (
	"id" text PRIMARY KEY NOT NULL,
	"track" text NOT NULL,
	"name" text NOT NULL,
	"organisation" text NOT NULL DEFAULT '',
	"phone" text NOT NULL DEFAULT '',
	"email" text NOT NULL DEFAULT '',
	"source" text NOT NULL DEFAULT 'other',
	"source_detail" text NOT NULL DEFAULT '',
	"interest" text NOT NULL DEFAULT '',
	"requirement" text NOT NULL DEFAULT '',
	"stage" text NOT NULL DEFAULT 'new',
	"owner_id" text REFERENCES "students"("id"),
	"co_owner_ids" text NOT NULL DEFAULT '',
	"handoff_note" text NOT NULL DEFAULT '',
	"handed_off_at" BIGINT,
	"next_action" text NOT NULL DEFAULT '',
	"next_action_due" BIGINT,
	"last_contact_at" BIGINT,
	"demo_at" BIGINT,
	"demo_mode" text NOT NULL DEFAULT '',
	"demo_status" text NOT NULL DEFAULT '',
	"qualified" INTEGER NOT NULL DEFAULT 0,
	"qualified_reasons" text NOT NULL DEFAULT '',
	"outcome" text NOT NULL DEFAULT '',
	"outcome_reason" text NOT NULL DEFAULT '',
	"outcome_at" BIGINT,
	"legacy" INTEGER NOT NULL DEFAULT 0,
	"legacy_ref" text NOT NULL DEFAULT '',
	"lead_id" text REFERENCES "leads"("id"),
	"created_by" text REFERENCES "students"("id"),
	"created" BIGINT NOT NULL,
	"updated" BIGINT NOT NULL,
	CONSTRAINT "fc_track_check" CHECK ("track" IN ('school','business')),
	CONSTRAINT "fc_outcome_check" CHECK ("outcome" IN ('','won','lost','hold')),
	CONSTRAINT "fc_demo_status_check" CHECK ("demo_status" IN ('','booked','attended','no_show','cancelled'))
);
CREATE INDEX IF NOT EXISTS "fc_enquiry_track_stage" ON "fc_enquiries" ("track","stage");
CREATE INDEX IF NOT EXISTS "fc_enquiry_owner" ON "fc_enquiries" ("owner_id");
CREATE INDEX IF NOT EXISTS "fc_enquiry_due" ON "fc_enquiries" ("next_action_due") WHERE "outcome" = '';
CREATE UNIQUE INDEX IF NOT EXISTS "fc_enquiry_lead_once" ON "fc_enquiries" ("lead_id") WHERE "lead_id" IS NOT NULL;

CREATE TABLE IF NOT EXISTS "fc_followups" (
	"id" text PRIMARY KEY NOT NULL,
	"enquiry_id" text NOT NULL REFERENCES "fc_enquiries"("id"),
	"kind" text NOT NULL DEFAULT 'call',
	"note" text NOT NULL DEFAULT '',
	"due" BIGINT NOT NULL,
	"assignee_id" text REFERENCES "students"("id"),
	"done_at" BIGINT,
	"done_by" text REFERENCES "students"("id"),
	"result" text NOT NULL DEFAULT '',
	"created_by" text REFERENCES "students"("id"),
	"created" BIGINT NOT NULL,
	CONSTRAINT "fc_followup_kind_check" CHECK ("kind" IN ('call','whatsapp','email','visit','demo','meeting','other'))
);
CREATE INDEX IF NOT EXISTS "fc_followup_enquiry" ON "fc_followups" ("enquiry_id","due");
CREATE INDEX IF NOT EXISTS "fc_followup_open" ON "fc_followups" ("due") WHERE "done_at" IS NULL;

CREATE TABLE IF NOT EXISTS "fc_notes" (
	"id" text PRIMARY KEY NOT NULL,
	"enquiry_id" text NOT NULL REFERENCES "fc_enquiries"("id"),
	"staff_id" text REFERENCES "students"("id"),
	"kind" text NOT NULL DEFAULT 'note',
	"note" text NOT NULL,
	"created" BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS "fc_note_enquiry" ON "fc_notes" ("enquiry_id","created");

-- Append-only: decisions are never edited; a later decision supersedes an earlier one.
CREATE TABLE IF NOT EXISTS "fc_decisions" (
	"id" text PRIMARY KEY NOT NULL,
	"track" text NOT NULL DEFAULT 'both',
	"title" text NOT NULL,
	"decision" text NOT NULL,
	"reason" text NOT NULL DEFAULT '',
	"enquiry_id" text REFERENCES "fc_enquiries"("id"),
	"decided_by" text REFERENCES "students"("id"),
	"decided_on" BIGINT NOT NULL,
	"created" BIGINT NOT NULL,
	CONSTRAINT "fc_decision_track_check" CHECK ("track" IN ('school','business','both'))
);
CREATE INDEX IF NOT EXISTS "fc_decision_time" ON "fc_decisions" ("decided_on");

CREATE TABLE IF NOT EXISTS "fc_imports" (
	"id" text PRIMARY KEY NOT NULL,
	"track" text NOT NULL,
	"filename" text NOT NULL DEFAULT '',
	"rows_total" INTEGER NOT NULL DEFAULT 0,
	"rows_added" INTEGER NOT NULL DEFAULT 0,
	"rows_skipped" INTEGER NOT NULL DEFAULT 0,
	"skipped_detail" text NOT NULL DEFAULT '',
	"imported_by" text REFERENCES "students"("id"),
	"created" BIGINT NOT NULL
);
