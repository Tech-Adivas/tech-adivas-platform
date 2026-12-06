-- Ask ADIVAS (an assistant that answers only from the public site's own facts) and the job-advert skill check.
-- Counts only, no personal data. ask_events: how many questions were answered, handed to a counsellor or refused, per day.
-- ask_unanswered: the meaningful words of questions the site could not answer (contact details masked), kept 90 days, so the answers can be improved.
-- skill_lookups: how often each skill from the dictionary appeared in a pasted job advert and whether a course teaches it; the advert text itself is never stored.
CREATE TABLE IF NOT EXISTS "ask_events" (
	"day" TEXT NOT NULL,
	"kind" TEXT NOT NULL CHECK("kind" IN ('ask', 'xray')),
	"outcome" TEXT NOT NULL CHECK("outcome" IN ('ai', 'facts', 'handoff', 'refused', 'error')),
	"n" INTEGER NOT NULL DEFAULT 0,
	PRIMARY KEY("day", "kind", "outcome")
);
CREATE TABLE IF NOT EXISTS "ask_unanswered" (
	"id" TEXT PRIMARY KEY,
	"created" BIGINT NOT NULL,
	"topic" TEXT NOT NULL CHECK(length("topic") <= 120)
);
CREATE INDEX IF NOT EXISTS "ask_unanswered_created_idx" ON "ask_unanswered"("created");
CREATE TABLE IF NOT EXISTS "skill_lookups" (
	"day" TEXT NOT NULL,
	"skill" TEXT NOT NULL CHECK(length("skill") <= 60),
	"covered" INTEGER NOT NULL CHECK("covered" IN (0, 1)),
	"n" INTEGER NOT NULL DEFAULT 0,
	PRIMARY KEY("day", "skill")
);
