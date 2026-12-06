-- Use the institute-approved eight-week plan for the existing Tally Prime + GST draft.
-- Keep training hours, content versions, enrolments and learner progress intact.
UPDATE courses
SET weeks = 8,
    duration = regexp_replace(duration, '^(2[.]5 months|10 weeks)', '2 months')
WHERE id = 'tally-prime-gst' AND weeks = 10;
