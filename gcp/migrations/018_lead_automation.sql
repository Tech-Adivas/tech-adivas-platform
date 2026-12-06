-- Lead automation: priority from intent, automatic assignment, and response-time reminders.
ALTER TABLE "leads" ADD COLUMN "priority" text NOT NULL DEFAULT 'normal';
ALTER TABLE "leads" ADD CONSTRAINT "lead_priority_check" CHECK("priority" IN ('hot','warm','normal'));
ALTER TABLE "leads" ADD COLUMN "assigned_at" BIGINT;
-- Time of the last "no one has responded yet" reminder for this lead (0 = none sent), so a reminder goes out once.
ALTER TABLE "leads" ADD COLUMN "sla_notified" BIGINT NOT NULL DEFAULT 0;
