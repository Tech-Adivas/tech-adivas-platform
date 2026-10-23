import {publicCourses as courses, levelLabel, type Course} from './taxonomy';
import {CAREER_SUPPORT} from './career-support';

/**
 * Flagship learning routes: groupings of EXISTING catalogue programmes into a sensible order for one kind of learner.
 * A route is guidance, not a new programme: it never invents courses, durations or fees. Lengths and weekly effort are worked out
 * from each programme's published weeks and hours; projects, checkpoints and prerequisites come from the course content files.
 * Two routes remain (the most future-focused); every course id is checked in tests/learner-journeys.test.mjs.
 */
export type RouteStep = {course: string; role: 'start' | 'core' | 'option'; why: string};
export type FlagshipRoute = {
  id: string; title: string; short: string;
  learner: string;                  // intended learner, plain words
  startingKnowledge: string;        // what you need before the first step
  capability: string;               // realistic target capability after the required steps
  notThis: string;                  // what the route does NOT make you, said plainly
  steps: RouteStep[];
  language: string;                 // teaching language and Tamil support, as actually available
  careerScope: string;              // which career support applies
};

/** Career support for college and working learners, with the limits from lib/career-support.ts. */
const CAREER_SCOPE = `Placement assistance for college and working learners, for ${CAREER_SUPPORT.period.toLowerCase().replace(/\.$/, '')}: a resume builder and up to ${CAREER_SUPPORT.resumeReviews} counsellor resume reviews, AI mock-interview practice and ${CAREER_SUPPORT.humanMockInterviews} practice interview with a person, a Portfolio Project review, the Skill Passport and openings shared with ADIVAS.`;
const ENGLISH_ONLY = 'Taught in English. Practice questions and explanations are in English.';

export const flagshipRoutes: FlagshipRoute[] = [
  {
    id: 'software-development', title: 'Software Development for College and Career Learners', short: 'From front-end development to a full-stack application with GenAI.',
    learner: 'College students, graduates and career changers who want to build web applications.',
    startingKnowledge: 'Comfortable with a computer and English instructions. Check the entry requirements on each course page before you start; a counsellor can confirm the right starting point.',
    capability: 'Builds and explains a working web application with a database and an AI feature, using version control and basic tests.',
    notThis: 'Prepares you to apply for junior roles and keep learning; it does not guarantee a developer job.',
    steps: [
      {course: 'frontend-development-with-ai', role: 'start', why: 'Responsive, accessible web interfaces with HTML, CSS and JavaScript.'},
      {course: 'python-full-stack-genai', role: 'core', why: 'One coherent back-end stack, databases, APIs and a GenAI feature in a portfolio application.'},
    ],
    language: ENGLISH_ONLY,
    careerScope: CAREER_SCOPE,
  },
  {
    id: 'applied-generative-ai', title: 'Applied Generative AI and AI Development', short: 'Build and evaluate practical AI applications.',
    learner: 'Learners who can already program in Python and want to build AI applications.',
    startingKnowledge: 'Working Python: functions, files, JSON and calling a web API. An entry check is used before Generative AI.',
    capability: 'Builds a document assistant with model APIs, retrieval and source attribution, measures its quality, and documents its failure cases and limits.',
    notThis: 'Builds practical AI application skills. It is not a machine-learning research or AI-engineer qualification.',
    steps: [
      {course: 'generative-ai', role: 'start', why: 'Model APIs, structured outputs, tool use, retrieval and evaluation in one guided project.'},
      {course: 'rag-quality-evaluation', role: 'core', why: 'Measuring retrieval and answer quality with evidence, not impressions.'},
      {course: 'ai-agents-builder', role: 'option', why: 'Bounded agents and workflows with approval gates, for those who want automation.'},
      {course: 'ai-security-reliability', role: 'option', why: 'Prompt injection, unsafe output handling and reliability checks for AI applications.'},
    ],
    language: ENGLISH_ONLY,
    careerScope: CAREER_SCOPE,
  },
];

const byId = new Map<string, Course>(courses.map(c => [c.id as string, c]));
export const routeById = (id: string) => flagshipRoutes.find(r => r.id === id) ?? null;
export const routeCourse = (id: string): Course | undefined => byId.get(id);

/** Length and effort of the steps you must take (start + core), from the published programme lengths. Options are listed separately. */
export function routeCommitment(r: FlagshipRoute) {
  const req = r.steps.filter(s => s.role !== 'option').map(s => byId.get(s.course)!).filter(Boolean);
  const weeks = req.reduce((a, c) => a + c.weeks, 0), hours = req.reduce((a, c) => a + c.hours, 0);
  const perWeek = req.map(c => Math.round(c.hours / Math.max(1, c.weeks)));
  return {weeks, hours, months: Math.round(weeks / 4 * 2) / 2, perWeekMin: Math.min(...perWeek), perWeekMax: Math.max(...perWeek), courses: req.length};
}
export const levelOf = (id: string) => { const c = byId.get(id); return c ? levelLabel(c.level) : ''; };
