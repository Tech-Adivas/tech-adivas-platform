-- AI tutor: each learner's own conversation per course, and reports of bad answers for academic review.
-- Conversations are private to the learner (staff see only exchanges the learner reports) and are purged after 90 days.
CREATE TABLE "tutor_messages" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL REFERENCES "students"("id"),
	"course_id" text NOT NULL REFERENCES "courses"("id"),
	"role" text NOT NULL CHECK("role" IN ('user','assistant')),
	"content" text NOT NULL,
	"created" BIGINT NOT NULL
);
CREATE INDEX "tutor_user_course_index" ON "tutor_messages" ("user_id","course_id","created");

CREATE TABLE "tutor_reports" (
	"id" text PRIMARY KEY NOT NULL,
	"message_id" text NOT NULL,
	"user_id" text NOT NULL REFERENCES "students"("id"),
	"course_id" text NOT NULL REFERENCES "courses"("id"),
	"question" text NOT NULL,
	"answer" text NOT NULL,
	"reason" text NOT NULL,
	"status" text NOT NULL DEFAULT 'open' CHECK("status" IN ('open','resolved')),
	"created" BIGINT NOT NULL,
	"resolved_by" text,
	"resolved_at" BIGINT
);
CREATE UNIQUE INDEX "tutor_report_once" ON "tutor_reports" ("message_id","user_id");
