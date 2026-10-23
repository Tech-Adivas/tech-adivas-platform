-- A learner's self-check attempt for a lesson. Completing a lesson that has self-check questions requires that the learner has answered them (not that the answers are right).
-- Additive: no existing table changes, and lessons completed before this table existed stay complete.
CREATE TABLE IF NOT EXISTS "lesson_selfchecks" (
	"student_id" text NOT NULL REFERENCES "students"("id"),
	"course_id" text NOT NULL,
	"lesson_id" text NOT NULL,
	"answers" text NOT NULL,
	"checked_at" BIGINT NOT NULL,
	PRIMARY KEY ("student_id","course_id","lesson_id")
);
