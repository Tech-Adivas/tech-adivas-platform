-- CRM foundation for the Follow-up centre: one system for enquiries.
-- Priority and reply deadline, tags, admin-defined custom fields, saved views, import templates and import undo, duplicate merge, consent and do-not-contact,
-- and a link back to the website lead so a repeat enquiry on the form shows up in the centre. No fee or price columns.
ALTER TABLE "fc_enquiries" ADD COLUMN IF NOT EXISTS "priority" text NOT NULL DEFAULT 'normal';
ALTER TABLE "fc_enquiries" ADD COLUMN IF NOT EXISTS "tags" text NOT NULL DEFAULT '';
ALTER TABLE "fc_enquiries" ADD COLUMN IF NOT EXISTS "custom" text NOT NULL DEFAULT '{}';
ALTER TABLE "fc_enquiries" ADD COLUMN IF NOT EXISTS "guardian_name" text NOT NULL DEFAULT '';
ALTER TABLE "fc_enquiries" ADD COLUMN IF NOT EXISTS "city" text NOT NULL DEFAULT '';
ALTER TABLE "fc_enquiries" ADD COLUMN IF NOT EXISTS "consent_at" BIGINT;
ALTER TABLE "fc_enquiries" ADD COLUMN IF NOT EXISTS "no_contact" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "fc_enquiries" ADD COLUMN IF NOT EXISTS "import_id" text;
ALTER TABLE "fc_enquiries" ADD COLUMN IF NOT EXISTS "merged_into" text;
ALTER TABLE "fc_enquiries" ADD COLUMN IF NOT EXISTS "lead_msg_len" INTEGER NOT NULL DEFAULT 0;
DO $$ BEGIN
  ALTER TABLE "fc_enquiries" ADD CONSTRAINT "fc_priority_check" CHECK ("priority" IN ('hot','warm','normal'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
CREATE INDEX IF NOT EXISTS "fc_enquiry_import" ON "fc_enquiries" ("import_id") WHERE "import_id" IS NOT NULL;
CREATE INDEX IF NOT EXISTS "fc_enquiry_merged" ON "fc_enquiries" ("merged_into") WHERE "merged_into" IS NOT NULL;

CREATE TABLE IF NOT EXISTS "fc_fields" (
	"id" text PRIMARY KEY NOT NULL,
	"track" text NOT NULL DEFAULT 'both',
	"key" text NOT NULL,
	"label" text NOT NULL,
	"kind" text NOT NULL DEFAULT 'text',
	"options" text NOT NULL DEFAULT '',
	"required" INTEGER NOT NULL DEFAULT 0,
	"active" INTEGER NOT NULL DEFAULT 1,
	"position" INTEGER NOT NULL DEFAULT 0,
	"created" BIGINT NOT NULL,
	CONSTRAINT "fc_field_track_check" CHECK ("track" IN ('school','business','both')),
	CONSTRAINT "fc_field_kind_check" CHECK ("kind" IN ('text','number','date','choice'))
);
CREATE UNIQUE INDEX IF NOT EXISTS "fc_field_key" ON "fc_fields" ("key");

CREATE TABLE IF NOT EXISTS "fc_views" (
	"id" text PRIMARY KEY NOT NULL,
	"owner_id" text NOT NULL REFERENCES "students"("id"),
	"name" text NOT NULL,
	"filters" text NOT NULL DEFAULT '{}',
	"shared" INTEGER NOT NULL DEFAULT 0,
	"created" BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS "fc_view_owner" ON "fc_views" ("owner_id");

CREATE TABLE IF NOT EXISTS "fc_import_templates" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"track" text NOT NULL,
	"mapping" text NOT NULL DEFAULT '{}',
	"defaults" text NOT NULL DEFAULT '{}',
	"created_by" text REFERENCES "students"("id"),
	"created" BIGINT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS "fc_import_template_name" ON "fc_import_templates" ("track","name");

ALTER TABLE "fc_imports" ADD COLUMN IF NOT EXISTS "mode" text NOT NULL DEFAULT 'add';
ALTER TABLE "fc_imports" ADD COLUMN IF NOT EXISTS "rows_updated" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "fc_imports" ADD COLUMN IF NOT EXISTS "status" text NOT NULL DEFAULT 'done';
ALTER TABLE "fc_imports" ADD COLUMN IF NOT EXISTS "undone_at" BIGINT;
ALTER TABLE "fc_imports" ADD COLUMN IF NOT EXISTS "undone_by" text;
ALTER TABLE "fc_imports" ADD COLUMN IF NOT EXISTS "undo_detail" text NOT NULL DEFAULT '';
