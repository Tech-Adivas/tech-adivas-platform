// The screens the UI checks visit (ui-audit.mjs, css-diff.mjs, css-important.mjs), one list for all three.
// A path written as 'from >> prefix' is a page with an id in its address: open `from`, then follow the first link whose address starts with `prefix`
// (so the check uses real records from the demo data). The certificate check, shared passport and studio preview use the records the demo
// seed creates (`links` in .local/test-credentials.json); without them they are visited in their not-found state. Every page in app/ appears here at least once; tests/audit-plan.test.mjs checks that.
export const PUBLIC = ['/', '/services', '/readiness', '/contact', '/privacy', '/engineering', '/school', '/school/courses', '/school/courses/python-full-stack-genai', '/school/courses/python-full-stack-genai/curriculum',
  '/school/courses/ai-productivity', '/school/how-you-learn', '/school/challenge', '/school/routes', '/school/routes/software-development', '/school/certificates', '/school/placements', '/school/contact', '/school/privacy', '/school/sample',
  '/school/path', '/school/offers/not-an-offer', '/school/help', '/verify', '/learn', '/learn/reset', '/learn/privacy', '/tcps', '/tcps/courses', '/tcps/courses/dca', '/tcps/contact', '/tcps/privacy'];

export function plan(creds, links = {}) {
  const by = prefix => creds.find(a => a.email.startsWith(prefix));
  return [
    {role: 'visitor', acct: null, paths: PUBLIC},
    {role: 'learner', acct: by('learner@'), paths: ['/learn/home', '/learn/assignments', '/learn/quiz', '/learn/work', '/learn/results', '/learn/profile', '/learn/passport', '/learn/placements', '/learn/interview',
      '/learn/resume', '/learn/course/computer-basics', '/learn/attendance', '/learn/certificates', '/learn/announcements', '/learn/gradebook', '/learn/launchpad', '/notifications', '/learn?legacy=1',
      links.verify || '/verify/NOT-A-CODE', links.passport || '/passport/not-a-link']},
    {role: 'trainer', acct: by('trainer@'), paths: ['/trainer', '/trainer/assignments', '/trainer/quizzes', '/trainer/work', '/trainer/announcements', '/trainer/attendance', '/trainer/gradebook',
      '/trainer >> /trainer/batch/', '/trainer/attendance >> /trainer/learner/', '/admin/questions', '/admin/studio', '/admin/videos']},
    {role: 'parent', acct: by('parent@'), paths: ['/parent', '/parent >> /parent/child/']},
    {role: 'recruiter', acct: by('recruiter@'), paths: ['/recruiter']},
    {role: 'counsellor', acct: by('counsellor@'), paths: ['/admin/my-day', '/admin/leads', '/admin/admissions']},
    {role: 'finance', acct: by('finance@'), paths: ['/admin/collections', '/admin/invoices', '/admin/fees', '/admin/commercial']},
    {role: 'academic', acct: by('academic@'), paths: ['/admin/courses', '/admin/commercial', '/admin/question-coverage', '/admin/batches', '/admin/certificates', '/admin/guardians', '/admin/placements', '/admin/tutor-reports', '/admin/studio', '/admin/questions',
      '/admin/assessments', '/admin/attendance', '/admin/videos', links.preview || '/admin/studio/preview']},
    {role: 'admin', acct: by('institute@'), paths: ['/admin', '/admin/leads', '/admin/batches', '/admin/certificates', '/admin/guardians', '/admin/questions', '/admin/studio', '/admin/fees',
      '/admin/placements', '/admin/tutor-reports', '/admin/recommendations', '/admin/data-requests', '/admin/bulk-accounts', '/admin/ai-usage', '/admin/ask-insights', '/admin/audit', '/admin/corporate-queries', '/admin/assessments', '/admin/attendance', '/admin/videos']},
  ];
}

/** Turns a plan path into a real address; null when the demo data has no such link (reported by the caller). */
export async function resolve(page, base, path) {
  if (!path.includes(' >> ')) return path;
  const [from, prefix] = path.split(' >> ');
  await page.goto(base + from, {waitUntil: 'networkidle2', timeout: 60000});
  return page.evaluate(pre => { const a = [...document.querySelectorAll('a[href]')].find(x => x.getAttribute('href').startsWith(pre)); return a ? a.getAttribute('href') : null; }, prefix);
}

/** File name for a screenshot or snapshot: the template, not the id, so runs on different demo data compare. */
export const slug = path => (path.includes(' >> ') ? path.split(' >> ')[1] + 'id' : path).replace(/[^a-z0-9]+/gi, '_').replace(/^_|_$/g, '') || 'home';
