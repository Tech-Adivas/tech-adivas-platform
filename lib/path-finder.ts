import {levels, type Course, type Level} from './taxonomy';

/**
 * "Find my course": three questions, up to three courses. Pure and deterministic: the same answers always give the same courses, and nothing is stored or sent.
 * It offers only what the school teaches, and it never offers a course whose own audience list does not include the visitor (so a young learners' course
 * is never shown to a college student or a working professional). It is guidance, not a decision and not a promise of any outcome.
 */
export type Stage = 'college' | 'professional';
export type Knowledge = 'new' | 'some' | 'confident';
export type Interest = 'ai' | 'fullstack' | 'data' | 'cloud';
/** Only the interest is needed for a first answer; the other two refine it. Without them the finder offers courses written for adults (college or professional), newcomer-friendly first. */
export type Answers = {stage?: Stage; interest: Interest; knowledge?: Knowledge};
/** The only fields the finder needs about a course. `tiers` is who the course is written for (school, college, professional), from its course content. */
export type FinderCourse = {id: string; title: string; level: Level; weeks: number; outcome: string; tiers: string[]; /** Module titles (the skills covered) and the first portfolio project, from the course content. */ skills?: string[]; project?: string};
export type Suggestion = {course: FinderCourse; score: number};

export const STAGES: {id: Stage; label: string}[] = [{id: 'college', label: 'College student or graduate'}, {id: 'professional', label: 'Working professional'}];
export const KNOWLEDGE: {id: Knowledge; label: string}[] = [{id: 'new', label: 'I am new to it'}, {id: 'some', label: 'I know a little'}, {id: 'confident', label: 'I am fairly confident'}];
/** Each interest lists the courses that answer it, most future-focused first. Every id is a public course (tests check). */
export const INTERESTS: {id: Interest; label: string; ids: string[]}[] = [
  {id: 'ai', label: 'AI & Emerging Technologies', ids: ['generative-ai', 'forward-deployed-ai-engineering', 'ai-agents-builder', 'ai-machine-learning', 'rag-quality-evaluation', 'ai-security-reliability', 'ai-workflow-automation']},
  {id: 'fullstack', label: 'Software & Full-Stack Development', ids: ['python-full-stack-genai', 'java-full-stack-ai', 'mern-full-stack', 'frontend-development-with-ai']},
  {id: 'data', label: 'Data Analytics & Machine Learning', ids: ['data-science', 'ai-machine-learning', 'data-analytics-power-bi', 'ai-business-data-analysis']},
  {id: 'cloud', label: 'Cloud & DevOps', ids: ['cloud-devops']},
];
/** How well a course level suits what the visitor already knows (0 means never offered). */
const fit: Record<Knowledge, Partial<Record<Level, number>>> = {
  new: {beginner: 3, intermediate: 2, advanced: 1},
  some: {beginner: 1, intermediate: 3, advanced: 2},
  confident: {intermediate: 2, advanced: 3},
};

export function findCourses(all: readonly FinderCourse[], a: Answers, limit = 3): Suggestion[] {
  const ids = INTERESTS.find(i => i.id === a.interest)?.ids ?? [], k = a.knowledge ?? 'new';
  return all
    .filter(c => ids.includes(c.id) && (a.stage ? c.tiers.includes(a.stage) : c.tiers.some(t => t === 'college' || t === 'professional')) && (fit[k][c.level] ?? 0) > 0)
    .map(c => ({course: c, score: (fit[k][c.level] ?? 0) * 10 - ids.indexOf(c.id)}))
    .sort((x, y) => y.score - x.score || x.course.title.localeCompare(y.course.title))
    .slice(0, limit);
}

/** Programmes offered to school students: not advanced, and not an advanced diploma, specialisation, corporate or career-accelerator programme. Used by the catalogue's audience filter. */
const schoolExcluded = new Set(['advanced-diploma', 'advanced-specialisation', 'corporate', 'career-accelerator']);
export const suitsSchool = (c: Course) => !schoolExcluded.has(c.programType) && levels.find(x => x.id === c.level)!.rank <= 3;
