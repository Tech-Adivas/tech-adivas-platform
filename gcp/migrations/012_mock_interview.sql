-- Mock interview practice (text, private to the learner). No scores are stored; feedback is qualitative.
CREATE TABLE "interview_consents" (
	"user_id" text NOT NULL REFERENCES "students"("id"),
	"version" BIGINT NOT NULL,
	"accepted_at" BIGINT NOT NULL,
	PRIMARY KEY("user_id","version")
);

CREATE TABLE "interview_sessions" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL REFERENCES "students"("id"),
	"course_id" text NOT NULL REFERENCES "courses"("id"),
	"kind" text NOT NULL CHECK("kind" IN ('technical','behavioural')),
	"total" BIGINT NOT NULL,
	"status" text NOT NULL DEFAULT 'active' CHECK("status" IN ('active','awaiting_feedback','complete','abandoned')),
	"feedback" text,
	"created" BIGINT NOT NULL,
	"updated" BIGINT NOT NULL
);
CREATE INDEX "interview_user_index" ON "interview_sessions" ("user_id","created" DESC);
CREATE UNIQUE INDEX "one_open_interview" ON "interview_sessions" ("user_id") WHERE "status" IN ('active','awaiting_feedback');

CREATE TABLE "interview_turns" (
	"id" text PRIMARY KEY NOT NULL,
	"session_id" text NOT NULL REFERENCES "interview_sessions"("id") ON DELETE CASCADE,
	"n" BIGINT NOT NULL,
	"role" text NOT NULL CHECK("role" IN ('interviewer','candidate')),
	"content" text NOT NULL,
	"created" BIGINT NOT NULL,
	UNIQUE("session_id","n")
);
