-- A learner's saved resume: the parts they write themselves (headline, summary, education, experience, skills, languages, links).
-- Facts the institute holds (name, certificates, trainer-verified skills) are never stored here; they are read live when the resume is shown.
CREATE TABLE "resumes" (
	"student_id" text PRIMARY KEY NOT NULL REFERENCES "students"("id"),
	"data" text NOT NULL,
	"updated" BIGINT NOT NULL,
	CONSTRAINT "resume_size_check" CHECK(char_length("data") <= 20000)
);
