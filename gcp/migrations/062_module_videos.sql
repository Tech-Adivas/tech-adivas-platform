-- Module videos (phase 0: videos hosted on the institute's YouTube channel as unlisted, shown inside the signed-in learner portal). Additive only.
-- A video belongs to one week (module) of one course. `source` says where it is hosted, so other hosts (own storage, an external link) can be added without changing the learner screens;
-- `source_ref` is the host's own id (for YouTube the 11-character video id; never a full link). Nothing is shown to learners until a different authorised person publishes it
-- (maker-checker, like content_publish_check in 009 and the fee and commercial approvals): the database refuses a published row without a reviewer and a publish time,
-- and refuses a reviewer who is also the creator. Times are milliseconds, like the rest of the schema.

CREATE TABLE IF NOT EXISTS "module_videos" (
	"id" text PRIMARY KEY NOT NULL,
	"course_id" text NOT NULL REFERENCES "courses"("id"),
	"week" integer NOT NULL,
	"module" text NOT NULL DEFAULT '',
	"title" text NOT NULL,
	"description" text NOT NULL DEFAULT '',
	"source" text NOT NULL DEFAULT 'youtube',
	"source_ref" text NOT NULL,
	"duration_seconds" integer,
	"position" integer NOT NULL DEFAULT 1,
	"status" text NOT NULL DEFAULT 'draft',
	"author_name" text NOT NULL DEFAULT '',            -- the channel name the host reported when the video was attached
	"channel_check" text NOT NULL DEFAULT 'unconfirmed',   -- matched | unconfirmed | unreachable: what the attach-time check could establish about the channel
	"created_by" text NOT NULL REFERENCES "students"("id"),
	"reviewed_by" text REFERENCES "students"("id"),
	"published_at" BIGINT,
	"created" BIGINT NOT NULL,
	"updated" BIGINT NOT NULL,
	"transcript" text,
	"resources" text,                                  -- JSON list of {title,url}, https only (validated by the application)
	CONSTRAINT "module_videos_week_check" CHECK("week" >= 1 AND "week" <= 200),
	CONSTRAINT "module_videos_source_check" CHECK("source" IN ('youtube','hosted','external')),
	CONSTRAINT "module_videos_ref_check" CHECK("source" <> 'youtube' OR "source_ref" ~ '^[A-Za-z0-9_-]{11}$'),
	CONSTRAINT "module_videos_duration_check" CHECK("duration_seconds" IS NULL OR ("duration_seconds" >= 1 AND "duration_seconds" <= 86400)),
	CONSTRAINT "module_videos_status_check" CHECK("status" IN ('draft','in_review','published','retired')),
	CONSTRAINT "module_videos_check_check" CHECK("channel_check" IN ('matched','unconfirmed','unreachable')),
	CONSTRAINT "module_videos_publish_check" CHECK("status" <> 'published' OR ("reviewed_by" IS NOT NULL AND "published_at" IS NOT NULL AND "reviewed_by" <> "created_by"))
);
CREATE INDEX IF NOT EXISTS "module_videos_week_index" ON "module_videos" ("course_id","week","status","position");
-- The same hosted video is not attached twice to one week (a retired row does not count).
CREATE UNIQUE INDEX IF NOT EXISTS "module_videos_unique_ref" ON "module_videos" ("course_id","week","source","source_ref") WHERE "status" <> 'retired';

-- One row per learner and video: where they stopped, the furthest point reached (never goes back), seconds watched, and when it counted as complete.
CREATE TABLE IF NOT EXISTS "video_progress" (
	"student_id" text NOT NULL REFERENCES "students"("id"),
	"video_id" text NOT NULL REFERENCES "module_videos"("id"),
	"last_position_seconds" integer NOT NULL DEFAULT 0,
	"max_position_seconds" integer NOT NULL DEFAULT 0,
	"watched_seconds" integer NOT NULL DEFAULT 0,
	"reported_duration" integer,                       -- the player's own length, used only when staff did not enter one
	"completed_at" BIGINT,
	"updated" BIGINT NOT NULL,
	PRIMARY KEY ("student_id","video_id"),
	CONSTRAINT "video_progress_seconds_check" CHECK("last_position_seconds" >= 0 AND "max_position_seconds" >= "last_position_seconds" AND "watched_seconds" >= 0)
);

-- Audit of plays: who started which video, and when. The address is stored only as a one-way hash.
CREATE TABLE IF NOT EXISTS "video_views" (
	"id" text PRIMARY KEY NOT NULL,
	"student_id" text NOT NULL REFERENCES "students"("id"),
	"video_id" text NOT NULL REFERENCES "module_videos"("id"),
	"started" BIGINT NOT NULL,
	"ip_hash" text
);
CREATE INDEX IF NOT EXISTS "video_views_video_index" ON "video_views" ("video_id","started");
CREATE INDEX IF NOT EXISTS "video_views_student_index" ON "video_views" ("student_id","started");

-- The web application connects as adivas_app. Where the role does not exist this does nothing.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'adivas_app') THEN
    EXECUTE 'GRANT SELECT, INSERT, UPDATE, DELETE ON "module_videos","video_progress","video_views" TO adivas_app';
  END IF;
END $$;
