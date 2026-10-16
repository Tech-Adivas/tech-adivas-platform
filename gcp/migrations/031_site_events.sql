-- First-party, anonymous daily counters for the top of the admission funnel (course page views, learning-path finder completions).
-- No person, session, cookie, IP address or device is recorded: only (day, event, course) and a count. Enquiries, counselling requests, applications and
-- enrolments are already records in their own tables and are counted from those.
CREATE TABLE "site_events" (
	"day" text NOT NULL,
	"name" text NOT NULL,
	"ref" text NOT NULL DEFAULT '',
	"hits" BIGINT NOT NULL DEFAULT 0,
	PRIMARY KEY ("day","name","ref"),
	CONSTRAINT "site_event_name_check" CHECK("name" IN ('course_view','path_done')),
	CONSTRAINT "site_event_hits_check" CHECK("hits" >= 0),
	CONSTRAINT "site_event_day_check" CHECK("day" ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$')
);
