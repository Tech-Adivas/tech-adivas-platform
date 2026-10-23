-- Commercial terms: payment methods, instalment plans, per-course terms (online or classroom availability, exam, material and project evaluation charges) and offers
-- (Starter Sprint, scholarship voucher). Additive only. Nothing here is public until a different authorised person approves it (maker-checker, like fees, migration 003):
-- the database refuses an approved row without an approver and an approval time, and refuses an approver who is also the last person to write or propose it.
-- Amounts are whole rupees. Dates are milliseconds, like the rest of the schema. No payment method, instalment plan or course term is seeded.

CREATE TABLE IF NOT EXISTS "payment_methods" (
	"id" text PRIMARY KEY NOT NULL,
	"label" text NOT NULL,
	"instructions" text NOT NULL DEFAULT '',
	"status" text NOT NULL DEFAULT 'draft',
	"created" BIGINT NOT NULL,
	"updated" BIGINT NOT NULL,
	"proposed_by" text REFERENCES "students"("id"),
	"approved_by" text REFERENCES "students"("id"),
	"approved_at" BIGINT,
	CONSTRAINT "payment_methods_status_check" CHECK("status" IN ('draft','proposed','approved','retired')),
	CONSTRAINT "payment_methods_approval_check" CHECK("status" <> 'approved' OR ("approved_by" IS NOT NULL AND "approved_at" IS NOT NULL AND "proposed_by" IS NOT NULL AND "approved_by" <> "proposed_by"))
);

CREATE TABLE IF NOT EXISTS "instalment_plans" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"course_id" text REFERENCES "courses"("id"),          -- null: every school course
	"instalments" integer NOT NULL,
	"schedule" text NOT NULL DEFAULT '',
	"down_payment_text" text NOT NULL DEFAULT '',
	"charges_text" text NOT NULL DEFAULT '',
	"charges_amount" BIGINT,                               -- total of any stated charges, whole rupees; null when the plan states none
	"valid_from" BIGINT,
	"valid_to" BIGINT,
	"status" text NOT NULL DEFAULT 'draft',
	"created" BIGINT NOT NULL,
	"updated" BIGINT NOT NULL,
	"proposed_by" text REFERENCES "students"("id"),
	"approved_by" text REFERENCES "students"("id"),
	"approved_at" BIGINT,
	CONSTRAINT "instalment_plans_count_check" CHECK("instalments" BETWEEN 2 AND 60),
	CONSTRAINT "instalment_plans_charges_check" CHECK("charges_amount" IS NULL OR "charges_amount" >= 0),
	CONSTRAINT "instalment_plans_dates_check" CHECK("valid_from" IS NULL OR "valid_to" IS NULL OR "valid_to" >= "valid_from"),
	CONSTRAINT "instalment_plans_status_check" CHECK("status" IN ('draft','proposed','approved','retired')),
	CONSTRAINT "instalment_plans_approval_check" CHECK("status" <> 'approved' OR ("approved_by" IS NOT NULL AND "approved_at" IS NOT NULL AND "proposed_by" IS NOT NULL AND "approved_by" <> "proposed_by"))
);
CREATE INDEX IF NOT EXISTS "instalment_plans_course_index" ON "instalment_plans" ("course_id","status");

-- One row per course. A null means "not stated" (never "no"); an explicit 0 fee means "no charge".
CREATE TABLE IF NOT EXISTS "course_terms" (
	"course_id" text PRIMARY KEY NOT NULL REFERENCES "courses"("id"),
	"online_available" boolean,
	"classroom_available" boolean,
	"exam_fee" BIGINT,
	"exam_fee_note" text NOT NULL DEFAULT '',
	"material_fee" BIGINT,
	"project_evaluation_fee" BIGINT,
	"status" text NOT NULL DEFAULT 'draft',
	"updated" BIGINT NOT NULL,
	"updated_by" text REFERENCES "students"("id"),
	"proposed_by" text REFERENCES "students"("id"),
	"approved_by" text REFERENCES "students"("id"),
	"approved_at" BIGINT,
	CONSTRAINT "course_terms_amounts_check" CHECK(COALESCE("exam_fee",0) >= 0 AND COALESCE("material_fee",0) >= 0 AND COALESCE("project_evaluation_fee",0) >= 0),
	CONSTRAINT "course_terms_status_check" CHECK("status" IN ('draft','proposed','approved','retired')),
	CONSTRAINT "course_terms_approval_check" CHECK("status" <> 'approved' OR ("approved_by" IS NOT NULL AND "approved_at" IS NOT NULL AND "proposed_by" IS NOT NULL AND "approved_by" <> "proposed_by"))
);

CREATE TABLE IF NOT EXISTS "offers" (
	"id" text PRIMARY KEY NOT NULL,
	"kind" text NOT NULL,
	"title" text NOT NULL,
	"price" BIGINT,
	"discount_amount" BIGINT,
	"credit_percent" integer,
	"weeks" integer,
	"eligibility" text NOT NULL DEFAULT '',
	"course_ids" text NOT NULL DEFAULT '',                 -- comma-separated course ids; empty means every school course
	"quantity" integer,
	"valid_from" BIGINT,
	"valid_to" BIGINT,
	"stackable" boolean NOT NULL DEFAULT false,
	"refund_policy" text NOT NULL DEFAULT '',
	"terms" text NOT NULL DEFAULT '',
	"status" text NOT NULL DEFAULT 'draft',
	"proposed_by" text REFERENCES "students"("id"),
	"approved_by" text REFERENCES "students"("id"),
	"approved_at" BIGINT,
	"created" BIGINT NOT NULL,
	"updated" BIGINT NOT NULL,
	CONSTRAINT "offers_kind_check" CHECK("kind" IN ('starter_sprint','scholarship_voucher','other')),
	CONSTRAINT "offers_amounts_check" CHECK(COALESCE("price",0) >= 0 AND COALESCE("discount_amount",0) >= 0 AND COALESCE("credit_percent",0) BETWEEN 0 AND 100 AND COALESCE("weeks",1) >= 1 AND COALESCE("quantity",0) >= 0),
	CONSTRAINT "offers_dates_check" CHECK("valid_from" IS NULL OR "valid_to" IS NULL OR "valid_to" >= "valid_from"),
	CONSTRAINT "offers_status_check" CHECK("status" IN ('draft','proposed','approved','retired')),
	CONSTRAINT "offers_approval_check" CHECK("status" <> 'approved' OR ("approved_by" IS NOT NULL AND "approved_at" IS NOT NULL AND "proposed_by" IS NOT NULL AND "approved_by" <> "proposed_by"))
);

-- Two draft offers for management to complete. They are never approved and never public until two people have decided them.
INSERT INTO "offers"("id","kind","title","price","credit_percent","weeks","eligibility","refund_policy","terms","status","created","updated")
SELECT 'starter-sprint','starter_sprint','Starter Sprint',2999,100,3,'To be confirmed by management','To be confirmed by management','To be confirmed by management','draft',
  (extract(epoch from now())*1000)::bigint,(extract(epoch from now())*1000)::bigint
WHERE NOT EXISTS (SELECT 1 FROM "offers" WHERE "id"='starter-sprint');
INSERT INTO "offers"("id","kind","title","discount_amount","eligibility","refund_policy","terms","status","created","updated")
SELECT 'scholarship-voucher','scholarship_voucher','Scholarship voucher',1500,'To be confirmed by management','To be confirmed by management','To be confirmed by management','draft',
  (extract(epoch from now())*1000)::bigint,(extract(epoch from now())*1000)::bigint
WHERE NOT EXISTS (SELECT 1 FROM "offers" WHERE "id"='scholarship-voucher');

-- The web application (and the TCPS site, which shares the same role) connects as adivas_app. Where the role does not exist this does nothing.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'adivas_app') THEN
    EXECUTE 'GRANT SELECT, INSERT, UPDATE, DELETE ON "payment_methods","instalment_plans","course_terms","offers" TO adivas_app';
  END IF;
END $$;
