-- Additive hardening migration (does not edit 001/002).
-- 1. Fees move out of "courses" into restricted tables with a maker-checker approval workflow.
-- 2. Explicit per-user permission grants (used for counsellor fee quotations).
-- 3. Invoices owned by a student. 4. Additional roles. 5. Lead lifecycle per the admissions workflow, with duplicate protection.

-- Fees -------------------------------------------------------------------------------------------------------------
CREATE TABLE "course_fees" (
	"course_id" text PRIMARY KEY NOT NULL REFERENCES "courses"("id"),
	"amount" BIGINT NOT NULL,
	"updated_by" text NOT NULL,
	"updated" BIGINT NOT NULL,
	CONSTRAINT "fee_amount_check" CHECK("amount" >= 0)
);
INSERT INTO "course_fees"("course_id","amount","updated_by","updated")
	SELECT "id","fee",'migration-003',(EXTRACT(EPOCH FROM now())*1000)::BIGINT FROM "courses" WHERE "fee" > 0 ON CONFLICT DO NOTHING;
-- The legacy column is kept (never dropped) but no longer holds fee data, so a careless SELECT * cannot leak it.
UPDATE "courses" SET "fee" = 0 WHERE "fee" > 0;

CREATE TABLE "fee_proposals" (
	"id" text PRIMARY KEY NOT NULL,
	"course_id" text NOT NULL REFERENCES "courses"("id"),
	"proposed_amount" BIGINT NOT NULL,
	"reason" text NOT NULL,
	"status" text NOT NULL DEFAULT 'pending',
	"proposed_by" text NOT NULL REFERENCES "students"("id"),
	"decided_by" text REFERENCES "students"("id"),
	"decided_at" BIGINT,
	"created" BIGINT NOT NULL,
	CONSTRAINT "proposal_amount_check" CHECK("proposed_amount" >= 0),
	CONSTRAINT "proposal_status_check" CHECK("status" IN ('pending','approved','rejected')),
	-- Maker-checker enforced by the database: a decision needs a decider, and nobody approves their own proposal.
	CONSTRAINT "proposal_decision_check" CHECK(("status" = 'pending' AND "decided_by" IS NULL) OR ("status" <> 'pending' AND "decided_by" IS NOT NULL AND "decided_at" IS NOT NULL AND "decided_by" <> "proposed_by"))
);
CREATE INDEX "proposal_course_status_index" ON "fee_proposals" ("course_id","status");

-- Explicit permission grants ---------------------------------------------------------------------------------------
CREATE TABLE "user_permissions" (
	"user_id" text NOT NULL REFERENCES "students"("id"),
	"permission" text NOT NULL,
	"granted_by" text NOT NULL REFERENCES "students"("id"),
	"granted" BIGINT NOT NULL,
	PRIMARY KEY("user_id","permission")
);

-- Invoices (a learner may read only their own) ------------------------------------------------------------------------
CREATE TABLE "invoices" (
	"id" text PRIMARY KEY NOT NULL,
	"student_id" text NOT NULL REFERENCES "students"("id"),
	"course_id" text NOT NULL REFERENCES "courses"("id"),
	"amount" BIGINT NOT NULL,
	"status" text NOT NULL DEFAULT 'due',
	"created_by" text NOT NULL REFERENCES "students"("id"),
	"created" BIGINT NOT NULL,
	CONSTRAINT "invoice_amount_check" CHECK("amount" > 0),
	CONSTRAINT "invoice_status_check" CHECK("status" IN ('due','paid','cancelled'))
);
CREATE INDEX "invoice_student_index" ON "invoices" ("student_id","created");

-- Roles ------------------------------------------------------------------------------------------------------------
-- "admin" stays valid (legacy institute administrator) so existing accounts keep working.
ALTER TABLE "students" DROP CONSTRAINT "account_role_check";
ALTER TABLE "students" ADD CONSTRAINT "account_role_check" CHECK("role" IN ('admin','trainer','counsellor','learner','super_admin','institute_admin','finance_admin','academic_head','parent'));

-- Leads: admissions lifecycle and duplicate protection -------------------------------------------------------------
ALTER TABLE "leads" DROP CONSTRAINT "lead_status_check";
DROP INDEX "lead_follow_up_index";
UPDATE "leads" SET "status" = CASE "status" WHEN 'counselling' THEN 'qualified' WHEN 'assessed' THEN 'qualified' WHEN 'applied' THEN 'admission_offered' WHEN 'converted' THEN 'enrolled' WHEN 'closed' THEN 'lost' ELSE "status" END;
ALTER TABLE "leads" ADD CONSTRAINT "lead_status_check" CHECK("status" IN ('new','contacted','qualified','demo_scheduled','demo_attended','admission_offered','enrolled','lost'));
CREATE INDEX "lead_follow_up_index" ON "leads" ("next_follow_up") WHERE "status" NOT IN ('enrolled','lost');
ALTER TABLE "leads" ADD COLUMN "phone_norm" text NOT NULL DEFAULT '';
ALTER TABLE "leads" ADD COLUMN "message" text NOT NULL DEFAULT '';
ALTER TABLE "leads" ADD COLUMN "request_type" text NOT NULL DEFAULT 'enquiry';
ALTER TABLE "leads" ADD COLUMN "contact_pref" text NOT NULL DEFAULT 'phone';
ALTER TABLE "leads" ADD COLUMN "consent_at" BIGINT;
ALTER TABLE "leads" ADD COLUMN "source_detail" text NOT NULL DEFAULT '';
ALTER TABLE "leads" ADD CONSTRAINT "lead_request_type_check" CHECK("request_type" IN ('enquiry','fee_request','demo','counselling','callback'));
-- At most one OPEN lead per phone number and course.
CREATE UNIQUE INDEX "lead_open_unique" ON "leads" ("phone_norm", COALESCE("interest_course_id", '')) WHERE "status" NOT IN ('enrolled','lost') AND "phone_norm" <> '';
