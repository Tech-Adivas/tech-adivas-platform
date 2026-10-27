-- Rename the two full-stack courses. Additive and idempotent; each update only changes the old default title, and the stored title copies that start with it.
UPDATE courses SET title = 'Python Full Stack Development with AI' WHERE id = 'python-full-stack-genai' AND title = 'Python Full Stack + GenAI';
UPDATE courses SET title = 'Java Full Stack Development with AI' WHERE id = 'java-full-stack-ai' AND title = 'Java Full Stack + AI';
UPDATE assessments SET title = REPLACE(title, 'Python Full Stack + GenAI', 'Python Full Stack Development with AI') WHERE course_id = 'python-full-stack-genai' AND title LIKE 'Python Full Stack + GenAI%';
UPDATE assessments SET title = REPLACE(title, 'Java Full Stack + AI', 'Java Full Stack Development with AI') WHERE course_id = 'java-full-stack-ai' AND title LIKE 'Java Full Stack + AI%';
