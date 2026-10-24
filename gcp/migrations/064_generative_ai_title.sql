-- Rename the Generative AI course to match its Python-based syllabus. Additive and idempotent; only changes the title from the old default.
UPDATE courses SET title = 'Applied Generative AI with Python' WHERE id = 'generative-ai' AND title = 'Generative AI';
