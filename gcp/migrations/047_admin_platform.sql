-- Admin platform fixes (additive; no unique indexes over existing rows).
-- Lead lifecycle: first response time, lost reason, won course; SLA clock restarts on assignment (assigned_at exists since 018).
ALTER TABLE "leads" ADD COLUMN IF NOT EXISTS "first_contacted_at" BIGINT;
ALTER TABLE "leads" ADD COLUMN IF NOT EXISTS "lost_reason" text NOT NULL DEFAULT '';
ALTER TABLE "leads" ADD COLUMN IF NOT EXISTS "lost_detail" text NOT NULL DEFAULT '';
ALTER TABLE "leads" ADD COLUMN IF NOT EXISTS "won_course_id" text;
ALTER TABLE "leads" ADD COLUMN IF NOT EXISTS "sla_escalated" BIGINT NOT NULL DEFAULT 0;
ALTER TABLE "leads" ADD COLUMN IF NOT EXISTS "followup_notified" BIGINT NOT NULL DEFAULT 0;
UPDATE "leads" SET "assigned_at"="created" WHERE "assigned_at" IS NULL AND "owner_id" IS NOT NULL;
UPDATE "leads" SET "first_contacted_at"="updated" WHERE "first_contacted_at" IS NULL AND "status"<>'new';

-- Paging and filter indexes (plain, safe on existing data).
CREATE INDEX IF NOT EXISTS "invoice_status_created_index" ON "invoices" ("status","created");
CREATE INDEX IF NOT EXISTS "invoice_created_index" ON "invoices" ("created");
CREATE INDEX IF NOT EXISTS "lead_status_created_index" ON "leads" ("status","created");
CREATE INDEX IF NOT EXISTS "audit_actor_created_index" ON "audit" ("actor","created");
CREATE INDEX IF NOT EXISTS "audit_action_created_index" ON "audit" ("action","created");
CREATE INDEX IF NOT EXISTS "audit_resource_index" ON "audit" ("resource");
