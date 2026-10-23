-- Operations fixes: why a class was cancelled and by whom (shown to learners); a note when a tutor report is reviewed. Additive only.
ALTER TABLE "batch_sessions" ADD COLUMN IF NOT EXISTS "cancel_reason" text;
ALTER TABLE "batch_sessions" ADD COLUMN IF NOT EXISTS "cancelled_by" text;
ALTER TABLE "tutor_reports" ADD COLUMN IF NOT EXISTS "resolution_note" text;
