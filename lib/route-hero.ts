/**
 * Data and logic of the homepage hero: one learning route, shown four ways (a route line, a skill circuit, a ticket and a swipe through real portfolio projects).
 * Everything comes from the real catalogue and course content: programme names, published hours and weeks, level, each programme's portfolio project and the
 * programme's own statement of who it suits at each level (school, college, professional). Routes are suggestions built from those facts; they are chosen per
 * audience, never promise an outcome, and show no fees.
 */
import {courseById, durationLabel} from './taxonomy';

export type Aud = 0 | 1 | 2;
export const TIERS = ['school', 'college', 'professional'] as const;
export type Tier = (typeof TIERS)[number];
export const STARTS = [{id: 0, label: 'School student (Classes 6 to 12)'}, {id: 1, label: 'College student or graduate'}, {id: 2, label: 'Working professional'}] as const;
/** School students begin with Computer Basics unless their goal already starts at a beginner programme. */
export const START_COURSE = 'computer-basics';
/** Levels a school student is offered: foundation and beginner programmes only. */
export const SCHOOL_LEVELS = ['beginner'];

export type Goal = {id: string; label: string; ids: string[]};
/** Goals and routes per audience. Chosen by hand from real programmes; the tests check that every programme exists, lists the audience as a fit, and (for school) is foundation or beginner level. */
export const GOALS_BY_AUDIENCE: Record<Aud, Goal[]> = {
  0: [
    {id: 'digital', label: 'Get confident with computers and office tools', ids: ['computer-basics', 'office-office-skills-word-excel-powerpoint', 'soft-skills-career-development']},
    {id: 'code', label: 'Learn to code', ids: ['computer-basics', 'python-foundation-programming-foundation-with-python', 'core-java-foundation']},
    {id: 'ai', label: 'Prepare for AI development', ids: ['computer-basics', 'python-foundation-programming-foundation-with-python']},
    {id: 'design', label: 'Design and draw', ids: ['computer-basics', 'autocad']},
    {id: 'career', label: 'Build study and career skills', ids: ['soft-skills-career-development', 'resume-building', 'ai-mock-interview']},
  ],
  1: [
    {id: 'software', label: 'Build software', ids: ['python-foundation-programming-foundation-with-python', 'core-java-foundation', 'frontend-development-with-ai', 'mern-full-stack']},
    {id: 'data', label: 'Work with data and AI', ids: ['python-foundation-programming-foundation-with-python', 'data-analytics-power-bi', 'ai-machine-learning']},
    {id: 'cloud', label: 'Run cloud and security', ids: ['linux-administration', 'cyber-security', 'cloud-devops']},
    {id: 'design', label: 'Design and CAD', ids: ['autocad', '2d-3d-design', 'dcad']},
    {id: 'accounts', label: 'Accounts and business tools', ids: ['tally-prime-gst', 'business-accounting', 'advanced-excel-power-bi']},
    {id: 'career', label: 'Get interview-ready', ids: ['soft-skills-career-development', 'resume-building', 'software-job-readiness-interview-training', 'ai-mock-interview']},
  ],
  2: [
    {id: 'data', label: 'Use data and Power BI at work', ids: ['advanced-excel-power-bi', 'data-analytics-power-bi', 'generative-ai']},
    {id: 'software', label: 'Move into software development', ids: ['python-foundation-programming-foundation-with-python', 'frontend-development-with-ai', 'software-job-readiness-interview-training']},
    {id: 'cloud', label: 'Secure and run systems', ids: ['linux-administration', 'cyber-security', 'cloud-devops']},
    {id: 'accounts', label: 'Accounts, GST and finance tools', ids: ['tally-prime-gst', 'business-accounting', 'advanced-excel-power-bi']},
    {id: 'ai', label: 'Develop AI applications (Python required)', ids: ['generative-ai', 'advanced-excel-power-bi', 'data-analytics-power-bi']},
    {id: 'career', label: 'Change or restart my career', ids: ['resume-building', 'software-job-readiness-interview-training', 'ai-mock-interview']},
  ],
};
export const goalsFor = (aud: Aud) => GOALS_BY_AUDIENCE[aud];
export const goalOf = (aud: Aud, id: string) => GOALS_BY_AUDIENCE[aud].find(g => g.id === id) ?? GOALS_BY_AUDIENCE[aud][0];

/** The skill circuit: seven skill areas with the real programmes behind each, and the links between them. */
export const NODES: {id: string; label: string; blurb: string; ids: string[]}[] = [
  {id: 'digital', label: 'Digital', blurb: 'Confident, safe computer use and office tools.', ids: ['computer-basics', 'office-office-skills-word-excel-powerpoint', 'soft-skills-career-development']},
  {id: 'code', label: 'Code', blurb: 'Programming foundations everything else builds on.', ids: ['python-foundation-programming-foundation-with-python', 'core-java-foundation', 'c-c-foundation', 'frontend-development-with-ai', 'mern-full-stack']},
  {id: 'systems', label: 'Systems', blurb: 'How machines, servers and security fit together.', ids: ['linux-administration', 'cyber-security']},
  {id: 'data', label: 'Data', blurb: 'Turn raw numbers into dashboards you can defend.', ids: ['data-analytics-power-bi', 'advanced-excel-power-bi', 'tally-prime-gst', 'business-accounting']},
  {id: 'cloud', label: 'Cloud', blurb: 'Package, ship and run what you built.', ids: ['cloud-devops']},
  {id: 'ai', label: 'AI', blurb: 'Use and evaluate AI with checks, not blind trust.', ids: ['generative-ai', 'ai-machine-learning']},
  {id: 'career', label: 'Career', blurb: 'Portfolio, resume and practice interviews.', ids: ['resume-building', 'software-job-readiness-interview-training', 'ai-mock-interview']},
];
export const LINKS: [string, string][] = [['digital', 'code'], ['digital', 'systems'], ['code', 'data'], ['systems', 'cloud'], ['data', 'ai'], ['cloud', 'ai'], ['ai', 'career']];

export type RouteCourse = {id: string; title: string; level: string; hours: number; weeks: number; months: string; href: string; project: string; problem: string; fit: Partial<Record<Tier, string>>};
export type ProjectInfo = {title: string; problem: string; fit: Partial<Record<Tier, string>>};
/** Builds the lookup the hero needs. `infoOf` supplies each programme's portfolio project and its audience-specific "who it suits" lines (read from the course content on the server). */
export function heroCourses(infoOf: (id: string) => ProjectInfo | null): Record<string, RouteCourse> {
  const out: Record<string, RouteCourse> = {}, want = new Set<string>([START_COURSE, ...([0, 1, 2] as Aud[]).flatMap(a => GOALS_BY_AUDIENCE[a].flatMap(g => g.ids)), ...NODES.flatMap(n => n.ids)]);
  for (const id of want) {
    const c = courseById(id); if (!c) continue; const i = infoOf(id);
    out[id] = {id, title: c.title.replace(/^Complete beginner - /, ''), level: c.level, hours: c.hours, weeks: c.weeks, months: durationLabel(c.weeks), href: '/school/courses/' + id, project: i?.title ?? '', problem: i?.problem ?? '', fit: i?.fit ?? {}};
  }
  return out;
}
/** Whether a programme is offered to an audience: the programme must list that audience as a fit, and school students see foundation and beginner levels only. */
export const offeredTo = (c: RouteCourse | undefined, aud: Aud) => !!c && !!c.fit[TIERS[aud]] && (aud !== 0 || SCHOOL_LEVELS.includes(c.level));
export function routeIds(goal: string, aud: Aud): string[] {
  const g = goalOf(aud, goal);
  return (aud === 0 && g.id !== 'career' && !g.ids.includes(START_COURSE) ? [START_COURSE, ...g.ids] : g.ids).slice(0, 4);
}
/** Which circuit nodes lie on a route, and which links join two of them. */
export function activeNodes(ids: string[]) {
  const on = new Set(NODES.filter(n => n.ids.some(i => ids.includes(i))).map(n => n.id));
  return {nodes: on, links: LINKS.filter(([a, b]) => on.has(a) && on.has(b))};
}
/** The shortest chain of skill areas from the start (Digital) to a chosen area, so picking any circle lights a path, not a single dot. */
export function pathTo(target: string): string[] {
  const from = 'digital', prev = new Map<string, string | null>([[from, null]]), queue = [from];
  while (queue.length) { const x = queue.shift()!; if (x === target) break; for (const [a, b] of LINKS) for (const [u, v] of [[a, b], [b, a]]) if (u === x && !prev.has(v)) { prev.set(v, x); queue.push(v); } }
  if (!prev.has(target)) return [target];
  const out: string[] = []; for (let x: string | null = target; x; x = prev.get(x) ?? null) out.unshift(x);
  return out;
}
export const pathLinks = (path: string[]): [string, string][] => path.slice(1).map((b, i) => [path[i], b] as [string, string]).filter(([a, b]) => LINKS.some(([x, y]) => (x === a && y === b) || (x === b && y === a)));
/** The route for a chosen skill area: one programme per area along the path (the gentlest one this audience is offered), keeping the last four so the chosen area is always the destination. */
export function routeForNode(target: string, aud: Aud, byId: Record<string, RouteCourse>): string[] {
  const ids: string[] = [];
  for (const n of pathTo(target)) { const id = nodeCourses(n, aud, byId)[0]; if (id && !ids.includes(id)) ids.push(id); }
  return ids.slice(-4);
}
/** The programmes of a circuit node that this audience is offered. */
export const nodeCourses = (nodeId: string, aud: Aud, byId: Record<string, RouteCourse>) => (NODES.find(n => n.id === nodeId)?.ids ?? []).filter(i => offeredTo(byId[i], aud));
/** The deck of portfolio projects for an audience (the programmes of the learner's current route come first): the programmes of that audience's goals, interleaved so the first cards are varied. Only offered programmes with a written project appear. */
export function projectDeck(byId: Record<string, RouteCourse>, aud: Aud, max = 10, first: string[] = []): string[] {
  const out: string[] = first.filter(id => byId[id]?.project && offeredTo(byId[id], aud)), goals = GOALS_BY_AUDIENCE[aud];
  for (let k = 0; k < 4; k++) for (const g of goals) { const id = g.ids[k]; if (id && byId[id]?.project && offeredTo(byId[id], aud) && !out.includes(id)) out.push(id); }
  return out.slice(0, max);
}
/** First sentence of a "who it suits" line, for a compact card. */
export const shortFit = (s: string | undefined, n = 150) => { if (!s) return ''; const one = s.split(/(?<=[.!?])\s/)[0]; return one.length <= n ? one : one.slice(0, one.lastIndexOf(' ', n - 1)).replace(/[,;:]$/, '') + '…'; };
