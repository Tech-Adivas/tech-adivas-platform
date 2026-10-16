-- Personalised course recommendations (admin-configurable), learner interests, entitlements (no billing), unlimited practice attempts.

-- What a learner says they are interested in (their own, editable). Subjects are validated against the taxonomy in code.
CREATE TABLE "student_interests" (
	"student_id" text NOT NULL REFERENCES "students"("id"),
	"subject" text NOT NULL,
	"created" BIGINT NOT NULL,
	PRIMARY KEY("student_id","subject")
);

-- Scoring rules for "Recommended for you". Weights are points; staff change them, the engine never hard-codes them.
CREATE TABLE "recommendation_rules" (
	"key" text PRIMARY KEY NOT NULL,
	"label" text NOT NULL,
	"description" text NOT NULL,
	"weight" BIGINT NOT NULL,
	"enabled" BIGINT NOT NULL DEFAULT 1,
	"updated" BIGINT NOT NULL,
	"updated_by" text REFERENCES "students"("id"),
	CONSTRAINT "rule_weight_check" CHECK("weight" BETWEEN 0 AND 100),
	CONSTRAINT "rule_enabled_check" CHECK("enabled" IN (0,1))
);
INSERT INTO "recommendation_rules"("key","label","description","weight","enabled","updated") VALUES
 ('next_level','Next level in a subject you study','The course is one level above the highest level you have enrolled in within the same subject.',40,1,0),
 ('same_level','Same-level course in a subject you study','A course at the level you already study, in the same subject.',15,1,0),
 ('interest_match','Matches an interest you chose','The course subject is one you told us you are interested in.',30,1,0),
 ('assessment_strength','Strong results in this subject','Your average on released assessments in this subject is at or above the threshold.',15,1,0),
 ('beginner_friendly','Good place to start','A foundation or beginner course, used when there is little history to personalise from.',10,1,0);
-- The assessment-strength threshold (percent) and how many suggestions to show are settings, kept as rules with weight = value.
INSERT INTO "recommendation_rules"("key","label","description","weight","enabled","updated") VALUES
 ('threshold_percent','Strength threshold (%)','Average released-assessment percentage that counts as strong. Value, not points.',70,1,0),
 ('max_results','Number of suggestions','How many courses to show a learner. Value, not points.',3,1,0);

-- Entitlements: who may access which course, and why. Today access still comes from enrolments; this is the interface a future
-- subscription or trial would write to. Nothing here charges anyone.
CREATE TABLE "entitlements" (
	"id" text PRIMARY KEY NOT NULL,
	"student_id" text NOT NULL REFERENCES "students"("id"),
	"course_id" text NOT NULL REFERENCES "courses"("id"),
	"source" text NOT NULL,
	"status" text NOT NULL DEFAULT 'active',
	"starts" BIGINT NOT NULL,
	"ends" BIGINT,
	"created" BIGINT NOT NULL,
	"created_by" text REFERENCES "students"("id"),
	CONSTRAINT "entitlement_source_check" CHECK("source" IN ('enrolment','subscription','trial','grant')),
	CONSTRAINT "entitlement_status_check" CHECK("status" IN ('active','paused','ended'))
);
CREATE INDEX "entitlement_student_index" ON "entitlements" ("student_id","course_id");

-- Daily-practice quizzes may be unlimited (max_attempts = 0). Graded assessments keep 1 to 10 attempts.
ALTER TABLE "quizzes" DROP CONSTRAINT "quiz_numbers_check";
ALTER TABLE "quizzes" ADD CONSTRAINT "quiz_numbers_check" CHECK("duration_minutes" BETWEEN 1 AND 300 AND "pass_percent" BETWEEN 0 AND 100 AND "max_attempts" BETWEEN 0 AND 10 AND "pool_size" BETWEEN 1 AND 100);
ALTER TABLE "quizzes" ADD CONSTRAINT "quiz_unlimited_check" CHECK("max_attempts" > 0 OR "kind" = 'daily_practice');
