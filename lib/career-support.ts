/**
 * Career-support limits, decided by the institute on 2026-10-20 and shown on the placements, route and course pages.
 * Human services are kept few and well-timed so counsellors can actually deliver them; AI practice uses the limit the
 * platform already enforces (lib/interview.ts SESSIONS_PER_DAY). Change the numbers here and every page follows.
 */
export const CAREER_SUPPORT = {
  eligibility: 'College students, graduates and working learners enrolled in an ADIVAS course. School learners get study and progression guidance instead.',
  period: 'From enrolment until 6 months after you complete your course.',
  periodMonths: 6,
  resumeReviews: 2,          // one on your first draft, one before you start applying
  portfolioReviews: 1,       // your Portfolio Project write-up, before you share it with employers
  humanMockInterviews: 1,    // with a counsellor or trainer, near the end of the course
  aiPracticePerDay: 3,       // matches lib/interview.ts SESSIONS_PER_DAY
};
export const careerSupportItems = [
  {title: 'Resume builder and reviews', text: `A guided resume builder, plus up to ${CAREER_SUPPORT.resumeReviews} resume reviews by a counsellor: one on your first draft and one before you start applying.`},
  {title: 'Interview practice', text: `AI mock-interview practice, up to ${CAREER_SUPPORT.aiPracticePerDay} sessions a day, and ${CAREER_SUPPORT.humanMockInterviews} practice interview with a counsellor or trainer near the end of your course.`},
  {title: 'Portfolio review', text: `${CAREER_SUPPORT.portfolioReviews} review of your Portfolio Project write-up before you share it with employers.`},
  {title: 'Skill Passport and openings', text: 'A private Skill Passport you can share by link, and openings that employers share with ADIVAS, shown when you meet their stated requirements.'},
];
