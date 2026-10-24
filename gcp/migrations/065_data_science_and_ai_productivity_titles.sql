-- Rename two courses to say what they teach. Additive and idempotent; each update only changes the old default title.
UPDATE courses SET title = 'Applied Data Science & Machine Learning Systems' WHERE id = 'data-science' AND title = 'Data Science';
UPDATE courses SET title = 'AI Productivity & Verification for Office Work' WHERE id = 'ai-productivity' AND title = 'AI Productivity';
