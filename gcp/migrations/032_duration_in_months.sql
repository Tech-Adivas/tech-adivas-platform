-- Course lengths are shown in months (the institute plans four teaching weeks to a month). Only rows still holding the exact old text change; the numeric weeks column and every other field stay as they are.
UPDATE courses SET duration = '2.5 months · 100 training hrs' WHERE id = 'tally-prime-gst' AND duration = '10 weeks · 100 training hrs';
UPDATE courses SET duration = '4.5 months · 180 training hrs' WHERE id = 'business-accounting' AND duration = '18 weeks · 180 training hrs';
UPDATE courses SET duration = '2.5 months · 72 training hrs' WHERE id = 'core-java-foundation' AND duration = '10 weeks · 72 training hrs';
UPDATE courses SET duration = '2.5 months · 72 training hrs' WHERE id = 'c-c-foundation' AND duration = '10 weeks · 72 training hrs';
UPDATE courses SET duration = '2 months · 48 training hrs' WHERE id = 'python-foundation-programming-foundation-with-python' AND duration = '8 weeks · 48 training hrs';
UPDATE courses SET duration = '3 months · 120 training hrs' WHERE id = 'advanced-java-backend-development' AND duration = '12 weeks · 120 training hrs';
UPDATE courses SET duration = '2 months · 80 training hrs' WHERE id = 'advanced-c-c' AND duration = '8 weeks · 80 training hrs';
UPDATE courses SET duration = '5.5 months · 192 training hrs' WHERE id = 'core-advanced-java-combined-programme' AND duration = '22 weeks · 192 training hrs';
UPDATE courses SET duration = '4.5 months · 152 training hrs' WHERE id = 'c-c-foundation-advanced-combined-programme' AND duration = '18 weeks · 152 training hrs';
UPDATE courses SET duration = '1.5 months · 60 training hrs' WHERE id = 'computer-basics' AND duration = '6 weeks · 60 training hrs';
UPDATE courses SET duration = '2 months · 48 training hrs' WHERE id = 'office-office-skills-word-excel-powerpoint' AND duration = '8 weeks · 48 training hrs';
UPDATE courses SET duration = '3 months · 78 training hrs' WHERE id = 'complete-beginner-complete-beginner-office-programme' AND duration = '12 weeks · 78 training hrs';
UPDATE courses SET duration = '2 months · 60 training hrs' WHERE id = 'soft-skills-career-development' AND duration = '8 weeks · 60 training hrs';
UPDATE courses SET duration = '3 months · 144 training hrs' WHERE id = 'software-job-readiness-interview-training' AND duration = '12 weeks · 144 training hrs';
UPDATE courses SET duration = '1 week' WHERE id = 'resume-building' AND duration = '6 hrs total · 4 guided + 2 practice';
UPDATE courses SET duration = '1 week' WHERE id = 'ai-mock-interview' AND duration = '2 sessions · 2 hrs total';
