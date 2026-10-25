/**
 * Professional role titles per course, with market pay figures read from AmbitionBox's public role pages on 25 Oct 2026.
 * Pay is the market range for the ROLE across India, never an outcome of a course. Amounts are lakh rupees a year.
 * Source pages: https://www.ambitionbox.com/profile/<slug>-salary (the research file lists each one).
 */
export type RolePay = {typical: [number, number]; exp: string; start?: {exp: string; range: [number, number]}; n: string; updated: string; slug: string};

export const ROLE_PAY: Record<string, RolePay> = {
  'Data Analyst': {typical: [6.5, 7.2], exp: '0-6', start: {exp: '0-1', range: [3.5, 5.1]}, n: '1.5 lakh', updated: '24 Oct 2026', slug: 'data-analyst'},
  'Data Scientist': {typical: [15.3, 16.9], exp: '1-8', start: {exp: '1-3', range: [11.3, 12.5]}, n: '61.7k', updated: '23 Oct 2026', slug: 'data-scientist'},
  'Machine Learning Engineer': {typical: [12.6, 13.9], exp: '1-6', start: {exp: '1-3', range: [9.2, 10.2]}, n: '9.8k', updated: '23 Oct 2026', slug: 'machine-learning-engineer'},
  'AI Engineer': {typical: [15, 16.6], exp: '1-6', start: {exp: '1-3', range: [10.4, 11.5]}, n: '5.2k', updated: '22 Oct 2026', slug: 'ai-engineer'},
  'Business Analyst': {typical: [9.6, 10.6], exp: '1-9', start: {exp: '1-3', range: [7, 7.7]}, n: '1.5 lakh', updated: '22 Oct 2026', slug: 'business-analyst'},
  'Business Intelligence Analyst': {typical: [9.4, 10.4], exp: '1-8', start: {exp: '1-3', range: [6.8, 7.5]}, n: '3.9k', updated: '23 Oct 2026', slug: 'business-intelligence-analyst'},
  'Power BI Developer': {typical: [6.7, 7.4], exp: '2-5', start: {exp: '1-3', range: [4.7, 5.1]}, n: '31.6k', updated: '24 Oct 2026', slug: 'power-bi-developer'},
  'MIS Executive': {typical: [3.2, 3.5], exp: '1-8', start: {exp: '1-3', range: [2.8, 3.1]}, n: '62k', updated: '25 Oct 2026', slug: 'mis-executive'},
  'Business Process Analyst': {typical: [7.9, 8.7], exp: '1-10', start: {exp: '1-3', range: [4.5, 5]}, n: '2.1k', updated: '24 Oct 2026', slug: 'business-process-analyst'},
  'Operations Executive': {typical: [3.2, 3.5], exp: '1-7', start: {exp: '1-3', range: [2.9, 3.2]}, n: '79.9k', updated: '25 Oct 2026', slug: 'operations-executive'},
  'Supply Chain Analyst': {typical: [7.4, 8.2], exp: '1-8', start: {exp: '1-3', range: [5.6, 6.2]}, n: '4.4k', updated: '24 Oct 2026', slug: 'supply-chain-analyst'},
  'Accountant': {typical: [3.4, 3.8], exp: '1-12', start: {exp: '1-3', range: [2.5, 2.7]}, n: '2.3 lakh', updated: '25 Oct 2026', slug: 'accountant'},
  'Finance Executive': {typical: [4.1, 4.5], exp: '1-9', start: {exp: '1-3', range: [3.5, 3.9]}, n: '43.5k', updated: '25 Oct 2026', slug: 'finance-executive'},
  'HR Executive': {typical: [3.5, 3.9], exp: '1-7', start: {exp: '1-3', range: [2.9, 3.2]}, n: '1.3 lakh', updated: '22 Oct 2026', slug: 'hr-executive'},
  'Recruiter': {typical: [4.5, 4.9], exp: '0-14', start: {exp: '0-1', range: [2.7, 3]}, n: '1.7k', updated: '25 Oct 2026', slug: 'recruiter'},
  'Marketing Executive': {typical: [3.6, 4], exp: '0-9', start: {exp: '0-1', range: [3.1, 3.4]}, n: '55.8k', updated: '25 Oct 2026', slug: 'marketing-executive'},
  'Sales Executive': {typical: [3.2, 3.6], exp: '1-8', start: {exp: '1-3', range: [2.8, 3.1]}, n: '2 lakh', updated: '23 Oct 2026', slug: 'sales-executive'},
  'Digital Marketing Executive': {typical: [3.3, 3.7], exp: '0-5', start: {exp: '0-1', range: [2.5, 2.8]}, n: '48.2k', updated: '25 Oct 2026', slug: 'digital-marketing-executive'},
  'SEO Executive': {typical: [2.6, 2.8], exp: '0-4', start: {exp: '0-1', range: [2, 2.2]}, n: '20.8k', updated: '25 Oct 2026', slug: 'seo-executive'},
  'Python Developer': {typical: [6.8, 7.5], exp: '0-4', start: {exp: '0-1', range: [3, 3.4]}, n: '17.1k', updated: '22 Oct 2026', slug: 'python-developer'},
  'Java Full Stack Developer': {typical: [7, 7.8], exp: '1-7', start: {exp: '1-3', range: [4.6, 5.1]}, n: '11.8k', updated: '25 Oct 2026', slug: 'java-full-stack-developer'},
  'Full Stack Developer': {typical: [9.1, 10.1], exp: '0-7', start: {exp: '0-1', range: [4.2, 4.6]}, n: '55.3k', updated: '22 Oct 2026', slug: 'full-stack-developer'},
  'MERN Stack Developer': {typical: [4.5, 5], exp: '0-4', start: {exp: '0-1', range: [2.6, 2.9]}, n: '6.7k', updated: '25 Oct 2026', slug: 'mern-stack-developer'},
  'Front End Developer': {typical: [6.1, 6.7], exp: '0-6', start: {exp: '0-1', range: [3.1, 3.4]}, n: '68.6k', updated: '22 Oct 2026', slug: 'front-end-developer'},
  'Web Developer': {typical: [4.4, 4.9], exp: '0-6', start: {exp: '0-1', range: [2.7, 2.9]}, n: '52.1k', updated: '25 Oct 2026', slug: 'web-developer'},
  'DevOps Engineer': {typical: [8.8, 9.8], exp: '2-6', start: {exp: '1-3', range: [5.8, 6.4]}, n: '1.2 lakh', updated: '24 Oct 2026', slug: 'devops-engineer'},
  'Cloud Engineer': {typical: [8.3, 9.2], exp: '1-7', start: {exp: '1-3', range: [5.2, 5.8]}, n: '24k', updated: '25 Oct 2026', slug: 'cloud-engineer'},
  'Information Security Analyst': {typical: [7.4, 8.1], exp: '1-7', start: {exp: '1-3', range: [5.5, 6.1]}, n: '7.2k', updated: '25 Oct 2026', slug: 'information-security-analyst'},
  'QA Engineer': {typical: [6.3, 6.9], exp: '1-6', start: {exp: '1-3', range: [4.2, 4.6]}, n: '85.7k', updated: '22 Oct 2026', slug: 'qa-engineer'},
  'Automation Engineer': {typical: [6.7, 7.4], exp: '1-7', start: {exp: '1-3', range: [4.3, 4.8]}, n: '21.2k', updated: '25 Oct 2026', slug: 'automation-engineer'},
  'Office Administrator': {typical: [4, 4.4], exp: '1-14', start: {exp: '1-3', range: [2.5, 2.7]}, n: '10.5k', updated: '24 Oct 2026', slug: 'office-administrator'},
  'Data Entry Operator': {typical: [2.3, 2.5], exp: '0-6', n: '76.5k', updated: '22 Oct 2026', slug: 'data-entry-operator'},
};

/** Two professional roles per course (the course's own content and level decide them); courses not listed show none. */
export const COURSE_ROLES: Record<string, string[]> = {
  'generative-ai': ['Python Developer', 'Automation Engineer'],
  'ai-machine-learning': ['Machine Learning Engineer', 'Data Scientist'],
  'data-science': ['Data Scientist', 'Data Analyst'],
  'data-analytics-power-bi': ['Data Analyst', 'Power BI Developer'],
  'ai-productivity': ['Operations Executive', 'Office Administrator'],
  'ai-workflow-automation': ['Business Process Analyst', 'Operations Executive'],
  'ai-business-data-analysis': ['Business Analyst', 'MIS Executive'],
  'rag-quality-evaluation': ['AI Engineer', 'QA Engineer'],
  'ai-security-reliability': ['Information Security Analyst', 'QA Engineer'],
  'ai-for-finance': ['Finance Executive', 'Accountant'],
  'ai-for-hr': ['HR Executive', 'Recruiter'],
  'ai-for-sales-marketing': ['Marketing Executive', 'Sales Executive'],
  'ai-agents-builder': ['AI Engineer', 'Python Developer'],
  'ops-supply-chain-analytics': ['Supply Chain Analyst', 'MIS Executive'],
  'java-full-stack-ai': ['Java Full Stack Developer', 'Full Stack Developer'],
  'frontend-development-with-ai': ['Front End Developer', 'Web Developer'],
  'python-full-stack-genai': ['Python Developer', 'Full Stack Developer'],
  'mern-full-stack': ['MERN Stack Developer', 'Full Stack Developer'],
  'cloud-devops': ['DevOps Engineer', 'Cloud Engineer'],
  'digital-marketing': ['Digital Marketing Executive', 'SEO Executive'],
  'business-accounting': ['Accountant', 'Finance Executive'],
  'tally-prime-gst': ['Accountant'],
  'computer-basics': ['Office Administrator', 'Data Entry Operator'],
};

const money = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));
const span = (r: [number, number]) => `₹${money(r[0])}–${money(r[1])} lakh`;
/** One role as display text: the market range, and the starting band when the source gives one. */
export function rolePay(title: string) {
  const p = ROLE_PAY[title];
  if (!p) return null;
  return {title, typical: span(p.typical), exp: p.exp.replace('-', '–') + ' years', start: p.start ? {range: span(p.start.range), exp: p.start.exp.replace('-', '–') + ' years'} : null, note: `AmbitionBox, India, ${p.n} salaries, updated ${p.updated}`, href: `https://www.ambitionbox.com/profile/${p.slug}-salary`};
}
export const courseRoles = (courseId: string) => (COURSE_ROLES[courseId] ?? []).map(t => rolePay(t)).filter((x): x is NonNullable<ReturnType<typeof rolePay>> => !!x);
