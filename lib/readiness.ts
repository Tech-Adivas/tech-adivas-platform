/**
 * AI & cloud readiness assessment (public, corporate site). Twelve self-assessed questions in four dimensions, scored in the browser.
 * The result is indicative, based only on the answers given: it is not an audit, a benchmark against other organisations or a promise of outcome.
 */
export type Dim = 'strategy' | 'data' | 'architecture' | 'governance';
export const dims: {id: Dim; title: string; blurb: string; practice: {title: string; href: string}; next: string}[] = [
  {id: 'strategy', title: 'Strategy & use cases', blurb: 'Clarity of the business problems, ownership and measures of success.', practice: {title: 'Architecture & advisory', href: '/services#software'}, next: 'Shortlist two or three business problems, name an owner for each and agree how success will be measured before choosing any technology.'},
  {id: 'data', title: 'Data & integration', blurb: 'How accessible, connected and trustworthy your business data is.', practice: {title: 'Platforms & integrations', href: '/services#integrations'}, next: 'Map where the key data lives, connect the two or three systems that matter most through documented interfaces and assign an owner for data quality.'},
  {id: 'architecture', title: 'Architecture & cloud', blurb: 'The state of your applications, hosting and release practices.', practice: {title: 'Cloud, DevOps & modernisation', href: '/services#cloud'}, next: 'Assess the applications that carry most risk or cost, then plan a staged path to automated testing and releases before any large migration.'},
  {id: 'governance', title: 'Security & governance', blurb: 'Access control, risk review and your people’s readiness for change.', practice: {title: 'Applied AI & automation', href: '/services#ai'}, next: 'Put role-based access, a lightweight risk review for new tools and a training plan in place first, so any AI introduced later can be governed.'},
];
const lvl = (a: string, b: string, c: string, d: string) => [a, b, c, d];
export type Q = {id: string; dim: Dim; text: string; options: string[]};
export const questions: Q[] = [
  {id: 'q1', dim: 'strategy', text: 'How clearly have you identified the business problems that technology could help solve?', options: lvl('Not yet', 'A few ideas, not prioritised', 'A prioritised list with owners', 'A prioritised list with business cases and measures')},
  {id: 'q2', dim: 'strategy', text: 'Who owns technology and AI decisions in your organisation?', options: lvl('No one in particular', 'Departments decide separately', 'A named leader', 'A steering group with a budget and a plan')},
  {id: 'q3', dim: 'strategy', text: 'How do you judge whether a technology initiative has succeeded?', options: lvl('There is no formal measure', 'Informal feedback', 'Defined measures for some projects', 'Measures tracked for every initiative')},
  {id: 'q4', dim: 'data', text: 'How accessible is the data you need to run the business?', options: lvl('Mostly in spreadsheets and email', 'In several systems, mostly exported by hand', 'In central systems with some integration', 'Integrated, governed and documented')},
  {id: 'q5', dim: 'data', text: 'How are your core systems connected to each other?', options: lvl('They are not connected', 'People re-enter data by hand', 'Some automated integrations', 'Monitored, API-based integrations')},
  {id: 'q6', dim: 'data', text: 'How confident are you in the quality of your data?', options: lvl('Not confident', 'It varies by team', 'Good in the key areas', 'Measured, with named owners')},
  {id: 'q7', dim: 'architecture', text: 'Where do your main applications run today?', options: lvl('On individual computers', 'On servers we manage ourselves', 'A mix of our own servers and cloud', 'In the cloud, with automation')},
  {id: 'q8', dim: 'architecture', text: 'How are changes released to your systems?', options: lvl('Manually and rarely', 'Manually, with some testing', 'Scripted, with automated tests', 'An automated pipeline with monitoring')},
  {id: 'q9', dim: 'architecture', text: 'How current is the technology behind your core applications?', options: lvl('Legacy and hard to change', 'Ageing but stable', 'Mostly current', 'Modern and actively maintained')},
  {id: 'q10', dim: 'governance', text: 'How is access to systems and data controlled?', options: lvl('Shared logins', 'Individual accounts, basic controls', 'Role-based access', 'Role-based access with audit and regular review')},
  {id: 'q11', dim: 'governance', text: 'How do you handle risk and compliance when adopting new technology?', options: lvl('There is no process', 'Case by case', 'A defined checklist', 'A review built into delivery, with named owners')},
  {id: 'q12', dim: 'governance', text: 'How ready are your people to adopt new tools?', options: lvl('Mostly unready', 'A few enthusiasts', 'Training is available', 'Structured change management and training')},
];
export const bands = ['Foundational', 'Developing', 'Established', 'Advanced'] as const;
export type Band = (typeof bands)[number];
export const bandOf = (score: number, max: number): Band => { const r = max ? score / max : 0; return r < 0.25 ? 'Foundational' : r < 0.5 ? 'Developing' : r < 0.75 ? 'Established' : 'Advanced'; };

export const timelines = ['Within 3 months', '3 to 6 months', '6 to 12 months', 'Just exploring'] as const;
export const roles = ['Business owner or director', 'Technology or IT leader', 'Operations or finance leader', 'Project or product manager', 'Other'] as const;

export type Answers = Record<string, number>;
export function score(ans: Answers) {
  const valid = (v: unknown) => Number.isInteger(v) && (v as number) >= 0 && (v as number) <= 3;
  const answered = questions.filter(q => valid(ans[q.id])).length;
  const per = dims.map(d => { const qs = questions.filter(q => q.dim === d.id), s = qs.reduce((a, q) => a + (valid(ans[q.id]) ? ans[q.id] : 0), 0), max = qs.length * 3; return {dim: d, score: s, max, band: bandOf(s, max)}; });
  const total = per.reduce((a, p) => a + p.score, 0), max = per.reduce((a, p) => a + p.max, 0);
  const focus = [...per].sort((a, b) => a.score - b.score || a.dim.title.localeCompare(b.dim.title)).slice(0, 2);
  return {complete: answered === questions.length, answered, per, total, max, band: bandOf(total, max), focus};
}
/** One-line signal that lets a person triage the follow-up (included in the staff notification). */
export const signalFor = (r: ReturnType<typeof score>, timeline: string) => `Readiness ${r.band} ${r.total}/${r.max}; timeline: ${timeline}`.slice(0, 80);
export const summaryFor = (r: ReturnType<typeof score>, ctx: {company: string; role: string; timeline: string}) =>
  [`AI & cloud readiness assessment. Company: ${ctx.company}. Role: ${ctx.role}. Timeline: ${ctx.timeline}.`, `Overall: ${r.band} (${r.total}/${r.max}).`, ...r.per.map(p => `${p.dim.title}: ${p.band} (${p.score}/${p.max}).`), `Suggested focus: ${r.focus.map(f => f.dim.title).join(' and ')}.`].join('\n').slice(0, 1800);
