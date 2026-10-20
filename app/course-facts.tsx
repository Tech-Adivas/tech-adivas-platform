import type {CourseContent} from '@/lib/course-content';
import {flagshipRoutes} from '@/lib/flagship-routes';
import {CAREER_SUPPORT} from '@/lib/career-support';

/**
 * The decision facts every course page shows, server-rendered so they work without scripts: who it is for, what to know first,
 * how learning is checked, language, certificate, career support, routes that include it, and FAQs. Built only from the course
 * content file and from how the platform behaves; nothing here is invented per course.
 */
const tierLabel = {school: 'School students', college: 'College students and graduates', professional: 'Working professionals'} as const;

export function CourseFacts({courseId, title, content}: {courseId: string; title: string; content: CourseContent}) {
  const tiers = [...new Set(content.audiences.map(a => a.tier))];
  const schoolOnly = tiers.length > 0 && tiers.every(t => t === 'school');
  const tamil = content.questions.some(q => q.tier === 'school' && /[஀-௿]/.test(q.ta?.q || ''));
  const routes = flagshipRoutes.filter(r => r.steps.some(s => s.course === courseId));
  const bp = content.assessmentBlueprint;
  const faqs: [string, string][] = [
    ['What should I know before joining?', content.prerequisites.length ? content.prerequisites.join(' ') : 'No specific prior knowledge is listed for this course.'],
    ['How much does it cost?', 'A counsellor shares the current fee, batch timings and a suitable learning plan when you ask. Asking does not commit you to anything.'],
    ['Will I get a certificate?', 'Yes, an ADIVAS institute certificate when the course requirements are met. It is not an external or vendor qualification.'],
    ...(schoolOnly ? [] : [['Does this course guarantee a job?', 'No. We prepare you for employment; we do not guarantee employment.'] as [string, string]]),
  ];
  return <section className="cf" aria-labelledby="cf-h">
    <h2 id="cf-h">Before you decide</h2>
    <div className="cf-grid">
      <div className="cf-box"><h3>Who it is for</h3>{content.audiences.length ? <ul>{content.audiences.map(a => <li key={a.tier}><b>{tierLabel[a.tier]}:</b> {a.fit}</li>)}</ul> : <p>Ask a counsellor whether this course suits you.</p>}</div>
      <div className="cf-box"><h3>What to know first</h3>{content.prerequisites.length ? <ul>{content.prerequisites.map(p => <li key={p}>{p}</li>)}</ul> : <p>No specific prior knowledge is listed.</p>}</div>
      <div className="cf-box"><h3>How your learning is checked</h3><p>{bp.weeklyFormat}</p><p>{bp.practical}</p>{bp.rubric.length > 0 && <p className="cf-small">Suggested weights, under academic review: {bp.rubric.map(r => `${r.criterion} ${r.weight}%`).join(' · ')}</p>}</div>
      <div className="cf-box"><h3>Language</h3><p>{tamil ? 'Taught in English. School-level practice questions, quizzes and explanations can also be switched to Tamil.' : 'Taught in English. Practice questions and explanations are in English.'}</p><p className="cf-small">Classroom, online or hybrid delivery depends on the batch; a counsellor confirms it.</p></div>
      <div className="cf-box"><h3>Certificate</h3><p>An ADIVAS institute certificate when the course weeks and graded quizzes are complete and, where recorded, attendance is at least 75%. Anyone can verify it with its code.</p><p className="cf-small"><a href="/school/certificates">How certificates work →</a></p></div>
      <div className="cf-box"><h3>Career support</h3><p>{schoolOnly ? 'For school learners: progress notes and guidance on what to learn next. No placement services.' : `For college and working learners, from enrolment until ${CAREER_SUPPORT.periodMonths} months after you complete the course: a resume builder and up to ${CAREER_SUPPORT.resumeReviews} counsellor resume reviews, AI interview practice and ${CAREER_SUPPORT.humanMockInterviews} practice interview with a person, a Portfolio Project review, the Skill Passport and openings shared with ADIVAS. We prepare you for employment; we do not guarantee employment.`}</p></div>
    </div>
    {routes.length > 0 && <p className="cf-routes">Part of {routes.length === 1 ? 'the learning route' : 'the learning routes'}: {routes.map((r, i) => <span key={r.id}>{i ? ', ' : ''}<a href={'/school/routes/' + r.id}>{r.title}</a></span>)}</p>}
    <h3 className="cf-faq-h">Questions about {title}</h3>
    <dl className="fr-faq">{faqs.map(([q, a]) => <div key={q}><dt>{q}</dt><dd>{a}</dd></div>)}</dl>
  </section>;
}
