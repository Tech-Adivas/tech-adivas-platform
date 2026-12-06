-- Admissions flow: lead -> application -> decision -> enrolment (+ invoice raised by Finance). Additive: existing rows keep working.
ALTER TABLE "applications" DROP CONSTRAINT "application_status_check";
ALTER TABLE "applications" ADD CONSTRAINT "application_status_check" CHECK("status" IN ('submitted','approved','rejected','withdrawn','enrolled'));
ALTER TABLE "applications" ADD COLUMN IF NOT EXISTS "reference" text;
ALTER TABLE "applications" ADD COLUMN IF NOT EXISTS "created_by" text REFERENCES "students"("id");
ALTER TABLE "applications" ADD COLUMN IF NOT EXISTS "preferred_batch_id" text REFERENCES "batches"("id");
ALTER TABLE "applications" ADD COLUMN IF NOT EXISTS "batch_id" text REFERENCES "batches"("id");
ALTER TABLE "applications" ADD COLUMN IF NOT EXISTS "fee_amount" BIGINT;
ALTER TABLE "applications" ADD COLUMN IF NOT EXISTS "audience" text NOT NULL DEFAULT 'college';
ALTER TABLE "applications" ADD COLUMN IF NOT EXISTS "note" text NOT NULL DEFAULT '';
ALTER TABLE "applications" ADD COLUMN IF NOT EXISTS "decision_reason" text NOT NULL DEFAULT '';
ALTER TABLE "applications" ADD COLUMN IF NOT EXISTS "enrolled_by" text REFERENCES "students"("id");
ALTER TABLE "applications" ADD COLUMN IF NOT EXISTS "enrolled_at" BIGINT;
ALTER TABLE "applications" ADD COLUMN IF NOT EXISTS "updated" BIGINT;
-- Reference numbers are unique when present (older rows have none).
CREATE UNIQUE INDEX IF NOT EXISTS "application_reference_unique" ON "applications" ("reference") WHERE "reference" IS NOT NULL;
CREATE INDEX IF NOT EXISTS "application_status_created_index" ON "applications" ("status","created");
CREATE INDEX IF NOT EXISTS "application_lead_index" ON "applications" ("lead_id");

-- A timeline of what happened to an application and who did it (append-only by convention; the audit log holds the tamper-evident copy).
CREATE TABLE IF NOT EXISTS "application_events" (
	"id" text PRIMARY KEY NOT NULL,
	"application_id" text NOT NULL REFERENCES "applications"("id"),
	"kind" text NOT NULL,
	"actor_id" text REFERENCES "students"("id"),
	"note" text NOT NULL DEFAULT '',
	"created" BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS "application_event_index" ON "application_events" ("application_id","created");
