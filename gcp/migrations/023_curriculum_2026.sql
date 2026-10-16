-- Course lengths follow the institute's 2026 curriculum (Adivas_Computer_Tally_GST_Business_Accounting_Curriculum_2026): guided hours and weeks
-- at five days a week of two-hour sessions. Only these three courses change; enrolments, progress and fees are untouched (they refer to the course id).
UPDATE "courses" SET "weeks" = 6,  "duration" = '6 weeks · 60 training hrs'   WHERE "id" = 'computer-basics';
UPDATE "courses" SET "weeks" = 10, "duration" = '10 weeks · 100 training hrs' WHERE "id" = 'tally-prime-gst';
UPDATE "courses" SET "weeks" = 18, "duration" = '18 weeks · 180 training hrs' WHERE "id" = 'business-accounting';
