-- The 2-hour AI Mock Interview is a single workshop, not a course: say so in its name. Additive and idempotent; only renames the proposed title.
UPDATE courses SET title = 'AI Mock Interview Workshop' WHERE id = 'ai-mock-interview' AND title = 'AI Mock Interview';
