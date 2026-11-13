-- Attendance times: when a learner arrived and when they left (epoch milliseconds, both optional).
-- time_in is filled by the learner's first Join on a Google Meet class, or typed by the trainer; time_out is typed by the trainer.
-- Absent and excused marks never carry times. The status (present, late, absent, excused) still decides the attendance percentage.
ALTER TABLE "attendance" ADD COLUMN IF NOT EXISTS "time_in" BIGINT;
ALTER TABLE "attendance" ADD COLUMN IF NOT EXISTS "time_out" BIGINT;
ALTER TABLE "attendance" ADD CONSTRAINT "attendance_time_order_check" CHECK ("time_in" IS NULL OR "time_out" IS NULL OR "time_out" > "time_in");
