-- Placement hub. Only real, recorded and verified information is ever shown publicly:
--  * an employer appears in the public list only after a SECOND staff member approves it with written evidence of the relationship;
--  * a placement counts in public figures only after a second staff member verifies it AND the learner confirms it.
CREATE TABLE "employers" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"website" text NOT NULL DEFAULT '',
	"contact_name" text NOT NULL DEFAULT '',
	"contact_email" text NOT NULL DEFAULT '',
	"notes" text NOT NULL DEFAULT '',
	"status" text NOT NULL DEFAULT 'prospect' CHECK("status" IN ('prospect','active','inactive')),
	"public_listing" BIGINT NOT NULL DEFAULT 0,
	"listing_evidence" text NOT NULL DEFAULT '',
	"created_by" text NOT NULL REFERENCES "students"("id"),
	"listing_approved_by" text REFERENCES "students"("id"),
	"created" BIGINT NOT NULL,
	"updated" BIGINT NOT NULL,
	CONSTRAINT "employer_listing_check" CHECK("public_listing" = 0 OR ("listing_approved_by" IS NOT NULL AND "listing_approved_by" <> "created_by" AND length("listing_evidence") >= 10 AND "status" = 'active'))
);
CREATE UNIQUE INDEX "employer_name_unique" ON "employers" (lower("name"));

CREATE TABLE "opportunities" (
	"id" text PRIMARY KEY NOT NULL,
	"employer_id" text NOT NULL REFERENCES "employers"("id"),
	"title" text NOT NULL,
	"kind" text NOT NULL CHECK("kind" IN ('job','internship','apprenticeship')),
	"location" text NOT NULL DEFAULT '',
	"mode" text NOT NULL DEFAULT 'onsite' CHECK("mode" IN ('onsite','remote','hybrid')),
	"description" text NOT NULL,
	"source_note" text NOT NULL,
	"course_ids" text NOT NULL DEFAULT '[]',
	"apply_by" BIGINT NOT NULL,
	"status" text NOT NULL DEFAULT 'draft' CHECK("status" IN ('draft','published','closed')),
	"created_by" text NOT NULL REFERENCES "students"("id"),
	"created" BIGINT NOT NULL,
	"published_at" BIGINT
);
CREATE INDEX "opportunity_status_index" ON "opportunities" ("status","apply_by");

CREATE TABLE "placement_profiles" (
	"user_id" text PRIMARY KEY NOT NULL REFERENCES "students"("id"),
	"opted_in" BIGINT NOT NULL DEFAULT 0,
	"headline" text NOT NULL DEFAULT '',
	"preferences" text NOT NULL DEFAULT '',
	"consent_at" BIGINT,
	"updated" BIGINT NOT NULL
);

CREATE TABLE "job_applications" (
	"id" text PRIMARY KEY NOT NULL,
	"opportunity_id" text NOT NULL REFERENCES "opportunities"("id"),
	"user_id" text NOT NULL REFERENCES "students"("id"),
	"status" text NOT NULL DEFAULT 'applied' CHECK("status" IN ('applied','shortlisted','interview','offered','joined','rejected','withdrawn')),
	"note" text NOT NULL DEFAULT '',
	"staff_note" text NOT NULL DEFAULT '',
	"created" BIGINT NOT NULL,
	"updated" BIGINT NOT NULL,
	UNIQUE("opportunity_id","user_id")
);

CREATE TABLE "placement_outcomes" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL REFERENCES "students"("id"),
	"employer_id" text NOT NULL REFERENCES "employers"("id"),
	"application_id" text REFERENCES "job_applications"("id"),
	"role_title" text NOT NULL,
	"kind" text NOT NULL CHECK("kind" IN ('job','internship','apprenticeship')),
	"start_date" text NOT NULL,
	"evidence" text NOT NULL,
	"recorded_by" text NOT NULL REFERENCES "students"("id"),
	"verified_by" text REFERENCES "students"("id"),
	"verified_at" BIGINT,
	"learner_confirmed_at" BIGINT,
	"created" BIGINT NOT NULL,
	CONSTRAINT "outcome_verifier_check" CHECK("verified_by" IS NULL OR "verified_by" <> "recorded_by"),
	CONSTRAINT "outcome_evidence_check" CHECK(length("evidence") >= 10),
	UNIQUE("user_id","employer_id","role_title","start_date")
);
