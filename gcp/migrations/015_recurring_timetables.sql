-- Recurring weekly timetables. A rule describes a pattern; its classes are ordinary batch_sessions rows tagged with the rule and date,
-- so attendance, clash constraints and learner schedules work exactly as before.
CREATE TABLE "timetable_rules" (
	"id" text PRIMARY KEY NOT NULL,
	"batch_id" text NOT NULL REFERENCES "batches"("id"),
	"weekdays" text NOT NULL,
	"start_minute" BIGINT NOT NULL,
	"duration_minutes" BIGINT NOT NULL,
	"room_id" text REFERENCES "rooms"("id"),
	"topic" text NOT NULL DEFAULT '',
	"effective_from" text NOT NULL,
	"effective_to" text NOT NULL,
	"status" text NOT NULL DEFAULT 'active' CHECK("status" IN ('active','superseded','ended')),
	"created_by" text NOT NULL REFERENCES "students"("id"),
	"created" BIGINT NOT NULL,
	CONSTRAINT "rule_minutes_check" CHECK("start_minute" BETWEEN 0 AND 1439 AND "duration_minutes" BETWEEN 15 AND 720),
	CONSTRAINT "rule_dates_check" CHECK("effective_from" ~ '^\d{4}-\d{2}-\d{2}$' AND "effective_to" ~ '^\d{4}-\d{2}-\d{2}$')
);
CREATE INDEX "rule_batch_index" ON "timetable_rules" ("batch_id","status");

ALTER TABLE "batch_sessions" ADD COLUMN "rule_id" text REFERENCES "timetable_rules"("id");
ALTER TABLE "batch_sessions" ADD COLUMN "series_date" text;
-- Set when staff move or cancel a single class, so changing the pattern later never overwrites that decision.
ALTER TABLE "batch_sessions" ADD COLUMN "modified" BIGINT NOT NULL DEFAULT 0;
-- The same rule can never create two classes for one date (generation is safe to repeat).
CREATE UNIQUE INDEX "one_class_per_rule_date" ON "batch_sessions" ("rule_id","series_date") WHERE "rule_id" IS NOT NULL;
