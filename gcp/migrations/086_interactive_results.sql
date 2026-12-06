-- Results of ADIVAS interactive units (animated walkthroughs, practice, sorting and checks inside a course week). One row per learner and item.
-- Answers are graded on the server; the page only ever sends a choice. Additive: no existing table changes.
CREATE TABLE IF NOT EXISTS "interactive_results" (
	"student_id" text NOT NULL REFERENCES "students"("id"),
	"course_id" text NOT NULL,
	"unit_id" text NOT NULL,
	"block_id" text NOT NULL,
	"item_id" text NOT NULL,
	"choice" text NOT NULL DEFAULT '',
	"correct" integer NOT NULL DEFAULT 0,
	"first_try" integer NOT NULL DEFAULT 0,
	"attempts" integer NOT NULL DEFAULT 0,
	"created" BIGINT NOT NULL,
	"updated" BIGINT NOT NULL,
	PRIMARY KEY ("student_id","course_id","unit_id","block_id","item_id")
);
CREATE INDEX IF NOT EXISTS "interactive_results_unit_index" ON "interactive_results" ("course_id","unit_id");
