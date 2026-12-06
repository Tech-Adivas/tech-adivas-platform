-- Skill Passport share links. The passport itself is never stored: it is computed from trainer-reviewed work, progress and certificates
-- each time it is viewed, so it cannot drift from the evidence. A share link is an unguessable token (only its hash is stored),
-- limited to the courses the learner chose, expiring, and revocable at any time.
CREATE TABLE "passport_shares" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL REFERENCES "students"("id"),
	"token_hash" text NOT NULL UNIQUE,
	"course_ids" text NOT NULL,
	"show_name" BIGINT NOT NULL DEFAULT 0,
	"created" BIGINT NOT NULL,
	"expires" BIGINT NOT NULL,
	"revoked_at" BIGINT
);
CREATE INDEX "passport_share_user_index" ON "passport_shares" ("user_id","created" DESC);
