import {catalogue} from './catalogue';
import {searchCourses, keywords} from './course-search';

/**
 * Course taxonomy for ADIVAS.
 *
 * Program type, subject area and level are three INDEPENDENT attributes. The 55 records in
 * `catalogue` (from TCPS_Programme_Fees.xlsx v6) stay the single source of truth for fee,
 * duration and title; this file only adds classification. Nothing here duplicates a course.
 *
 * Classifications are PROPOSED by the engineering team and require institute academic sign-off
 * (`classificationStatus`). They must not be presented as accredited levels.
 */

export const programTypes = [
  {id: 'foundation', label: 'Beginner', blurb: 'First steps: confidence with computers, office tools and core programming.'},
  {id: 'diploma', label: 'Diploma', blurb: 'Six-month structured diplomas.'},
  {id: 'advanced-diploma', label: 'Advanced & Post-Graduate Diploma', blurb: 'Longer higher-level diploma programmes.'},
  {id: 'professional-certificate', label: 'Professional Certificate', blurb: 'Focused certificate programmes in one skill area.'},
  {id: 'advanced-specialisation', label: 'Advanced & Specialisation', blurb: 'Deeper study for learners who already have the basics.'},
  {id: 'career-accelerator', label: 'Career Accelerator', blurb: 'Project-heavy programmes aimed at job readiness.'},
  {id: 'junior', label: 'School & Junior Technology', blurb: 'Age-appropriate programmes for school students.'},
  {id: 'corporate', label: 'Corporate & Executive', blurb: 'Programmes for organisations and working professionals.'},
] as const;

export const subjects = [
  {id: 'fundamentals', label: 'Computer Basics & Digital Confidence', goal: 'Become confident with computers and office work'},
  {id: 'programming', label: 'Programming & Software Development', goal: 'Become a software developer'},
  {id: 'ai-data', label: 'Artificial Intelligence & Data Science', goal: 'Work with data and AI'},
  {id: 'accounting', label: 'Accounting, Finance & Business Applications', goal: 'Work in accounts or business operations'},
  {id: 'cad-design', label: 'CAD, Design & Engineering Technology', goal: 'Work in design, drafting or publishing'},
  {id: 'hardware-security', label: 'Hardware, Networking & Cybersecurity', goal: 'Work in IT support, networking or security'},
  {id: 'cloud-devops', label: 'Cloud Computing & DevOps', goal: 'Work in cloud and infrastructure'},
  {id: 'digital-business', label: 'Digital Marketing & Business Technology', goal: 'Work in e-commerce and digital business'},
  {id: 'employability', label: 'Communication, Employability & Soft Skills', goal: 'Prepare for interviews and the workplace'},
] as const;

export const levels = [
  {id: 'beginner', label: 'Beginner', rank: 2},
  {id: 'intermediate', label: 'Intermediate', rank: 3},
  {id: 'advanced', label: 'Advanced', rank: 4},
  {id: 'professional', label: 'Professional Specialisation', rank: 5},
] as const;

export type ProgramType = (typeof programTypes)[number]['id'];
export type Subject = (typeof subjects)[number]['id'];
export type Level = (typeof levels)[number]['id'];
type Row = readonly [ProgramType, Subject, Level];

const F = 'foundation', D = 'diploma', AD = 'advanced-diploma', PC = 'professional-certificate', AS = 'advanced-specialisation', CA = 'career-accelerator';

/** id → [program type, subject, level]. Every catalogue id must appear exactly once (see test). */
const classification: Record<string, Row> = {
  'ai-productivity': [PC, 'ai-data', 'beginner'],
  'ai-workflow-automation': [PC, 'ai-data', 'intermediate'],
  'ai-for-teachers': [PC, 'ai-data', 'beginner'],
  'ai-business-data-analysis': [PC, 'ai-data', 'intermediate'],
  'rag-quality-evaluation': [PC, 'ai-data', 'advanced'],
  'ai-security-reliability': [PC, 'ai-data', 'advanced'],
  'ai-explorers-kids': [F, 'ai-data', 'beginner'],
  'ai-creative-coding-teens': [F, 'ai-data', 'beginner'],
  'ai-for-managers': [PC, 'ai-data', 'beginner'],
  'ai-for-finance': [PC, 'ai-data', 'intermediate'],
  'ai-for-sales-marketing': [PC, 'ai-data', 'beginner'],
  'ai-for-hr': [PC, 'ai-data', 'beginner'],
  'ai-agents-builder': [PC, 'ai-data', 'advanced'],
  'digital-marketing': [PC, 'digital-business', 'beginner'],
  'ai-everyday-basics': [PC, 'ai-data', 'beginner'],
  'ops-supply-chain-analytics': [PC, 'ai-data', 'intermediate'],
  'ai-prompt-engineering': [PC, 'ai-data', 'beginner'],
  // Diplomas
  'dca': [D, 'fundamentals', 'beginner'],
  'dcad': [D, 'cad-design', 'intermediate'],
  'doa-coa': [D, 'fundamentals', 'beginner'],
  'das': [D, 'accounting', 'intermediate'],
  'ddtp': [D, 'cad-design', 'beginner'],
  'doas': [D, 'accounting', 'beginner'],
  'dcht-ccht': [D, 'hardware-security', 'beginner'],
  'dmo': [D, 'fundamentals', 'beginner'],
  'dom': [D, 'fundamentals', 'intermediate'],
  'dim': [D, 'cad-design', 'beginner'],
  'dchnw': [D, 'hardware-security', 'intermediate'],
  'dacp': [D, 'programming', 'intermediate'],
  'dpdt': [D, 'programming', 'intermediate'],
  'dse': [D, 'programming', 'intermediate'],
  'dajp': [D, 'programming', 'advanced'],
  'ddn': [D, 'programming', 'intermediate'],
  'dit': [D, 'fundamentals', 'intermediate'],
  'dcs': [D, 'programming', 'intermediate'],
  // Advanced / higher / post-graduate diplomas
  'adse': [AD, 'programming', 'advanced'],
  'hdse': [AD, 'programming', 'advanced'],
  'pgdca-hdca': [AD, 'fundamentals', 'intermediate'],
  'pgdom-mdom': [AD, 'fundamentals', 'intermediate'],
  'pgdctt': [AD, 'employability', 'intermediate'],
  'pgdecom': [AD, 'digital-business', 'intermediate'],
  'hdim': [AD, 'cad-design', 'intermediate'],
  // Foundation & basic
  'computer-basics': [F, 'fundamentals', 'beginner'],
  'office-office-skills-word-excel-powerpoint': [F, 'fundamentals', 'beginner'],
  'python-foundation-programming-foundation-with-python': [F, 'programming', 'beginner'],
  'core-java-foundation': [F, 'programming', 'beginner'],
  'c-c-foundation': [F, 'programming', 'beginner'],
  'soft-skills-career-development': [F, 'employability', 'beginner'],
  // Professional certificates
  'tally-prime-gst': [PC, 'accounting', 'beginner'],
  'business-accounting': [PC, 'accounting', 'intermediate'],
  'advanced-excel-power-bi': [PC, 'accounting', 'intermediate'],
  'autocad': [PC, 'cad-design', 'beginner'],
  '2d-3d-design': [PC, 'cad-design', 'intermediate'],
  'core-advanced-java-combined-programme': [PC, 'programming', 'intermediate'],
  'c-c-foundation-advanced-combined-programme': [PC, 'programming', 'intermediate'],
  'frontend-development-with-ai': [PC, 'programming', 'intermediate'],
  'generative-ai': [PC, 'ai-data', 'intermediate'],
  'forward-deployed-ai-engineering': [PC, 'ai-data', 'advanced'],
  'data-analytics-power-bi': [PC, 'ai-data', 'intermediate'],
  'cyber-security': [PC, 'hardware-security', 'intermediate'],
  'linux-administration': [PC, 'cloud-devops', 'intermediate'],
  'cloud-devops': [PC, 'cloud-devops', 'advanced'],
  // Advanced & specialisation
  'advanced-java-backend-development': [AS, 'programming', 'advanced'],
  'advanced-c-c': [AS, 'programming', 'advanced'],
  'ai-machine-learning': [AS, 'ai-data', 'advanced'],
  // Career accelerators
  'java-full-stack-ai': [CA, 'programming', 'advanced'],
  'python-full-stack-genai': [CA, 'programming', 'advanced'],
  'mern-full-stack': [CA, 'programming', 'intermediate'],
  'data-science': [CA, 'ai-data', 'advanced'],
  'resume-building': [CA, 'employability', 'beginner'],
  'software-job-readiness-interview-training': [CA, 'employability', 'intermediate'],
  'ai-mock-interview': [CA, 'employability', 'beginner'],
};

export type CatalogueRecord = (typeof catalogue)[number];
export type Course = Omit<CatalogueRecord, 'topics'> & {
  topics: readonly string[];
  programType: ProgramType;
  subject: Subject;
  level: Level;
  /** Engineering-proposed; the institute's academic council has not approved it. */
  classificationStatus: 'proposed';
  /** Shown to learners as an hours-per-week figure derived from verified hours and proposed weeks. */
  hoursPerWeek: number;
};

export const courses: Course[] = catalogue.map(c => {
  const row = classification[c.id];
  if (!row) throw new Error('Course has no taxonomy classification: ' + c.id);
  return {...c, programType: row[0], subject: row[1], level: row[2], classificationStatus: 'proposed', hoursPerWeek: Math.round((c.hours / c.weeks) * 10) / 10};
});

/** Intensive pace used for estimates: three hours a day, six days a week. */
export const INTENSIVE_HOURS_PER_WEEK = 18;
/** Weeks needed at the intensive pace, or null when the published pace is already that fast (or the course is a single week). */
export const intensiveWeeks = (hours: number, weeks: number): number | null => {
  if (!(hours > 0) || weeks <= 1) return null;
  const w = Math.max(1, Math.ceil(hours / INTENSIVE_HOURS_PER_WEEK));
  return w < weeks ? w : null;
};
/** A course length in months, using the institute's planning rule of four teaching weeks to a month: 4 weeks is 1 month, 6 is 1.5 months, 12 is 3 months, 48 is 1 year. Under four weeks it stays in weeks. Week-by-week progress elsewhere is still counted in weeks. */
export function durationLabel(weeks: number): string {
  if (!Number.isFinite(weeks) || weeks <= 0) return '';
  if (weeks < 4) return `${weeks} week${weeks === 1 ? '' : 's'}`;
  if (weeks === 48) return '1 year';
  const m = Math.round((weeks / 4) * 10) / 10;
  return `${m} month${m === 1 ? '' : 's'}`;
}
/** The two top-level groups visitors browse by: AI courses, and full-stack and cloud engineering (the internal id stays 'skills'). */
export const courseGroups = [{id: 'ai', label: 'AI Courses'}, {id: 'skills', label: 'Full-Stack & Cloud Engineering'}] as const;
export type CourseGroup = (typeof courseGroups)[number]['id'];
export const groupOf = (c: {subject: string; title: string}): CourseGroup => c.subject === 'ai-data' || /\b(ai|artificial intelligence|generative|machine learning|prompt)\b/i.test(c.title) ? 'ai' : 'skills';
/**
 * The ADIVAS school site teaches AI and full-stack engineering only (owner decision, 2026-10-23): every AI course, plus the full-stack, front-end and cloud programmes below.
 * Every other course (diplomas, accounting, office, CAD, foundation programming) is left off the school site. It stays in the data so enrolled learners, batches,
 * certificates and fees keep working, and it belongs to the separate TCPS site (lib/sites.ts). To show a course on the school site, add its id to SCHOOL_EXTRA.
 */
const SCHOOL_EXTRA: ReadonlySet<string> = new Set(['java-full-stack-ai', 'python-full-stack-genai', 'mern-full-stack', 'frontend-development-with-ai', 'cloud-devops']);
export const PUBLIC_HIDDEN: ReadonlySet<string> = new Set(courses.filter(c => !(groupOf(c) === 'ai' || SCHOOL_EXTRA.has(c.id))).map(c => c.id));
export const isPublicCourse = (id: string) => !PUBLIC_HIDDEN.has(id);
/** The AI courses a visitor should meet first, in this order; any other AI course follows in catalogue order. */
const AI_PRIORITY = ['forward-deployed-ai-engineering', 'generative-ai', 'ai-agents-builder', 'rag-quality-evaluation', 'ai-security-reliability', 'ai-machine-learning', 'ai-workflow-automation', 'ai-prompt-engineering'];
/** Default order for the public course list: AI courses first (the priority ones in the order above), then full-stack and cloud engineering, each otherwise in catalogue order. */
export function aiFirst<T extends {id: string; subject: string; title: string}>(list: readonly T[]): T[] {
  const rank = (c: T) => { const i = AI_PRIORITY.indexOf(c.id); return groupOf(c) === 'ai' ? (i >= 0 ? i : AI_PRIORITY.length) : AI_PRIORITY.length + 1; };
  return list.map((c, i) => [c, i] as const).sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]).map(x => x[0]);
}
/** What visitors can see on the school site. */
export const publicCourses: Course[] = courses.filter(c => isPublicCourse(c.id));
export const publicCourseById = (id: string) => publicCourses.find(c => c.id === id);
export const courseById = (id: string) => courses.find(c => c.id === id);
export const programTypeLabel = (id: ProgramType) => programTypes.find(x => x.id === id)!.label;
/** The type label for the ADIVAS school site. Its only 'foundation' programmes are the two young-learner AI courses, so they are labelled by audience, not as a generic Beginner type (TCPS keeps programTypeLabel). */
export const schoolTypeLabel = (id: ProgramType) => id === 'foundation' ? 'Young learners' : programTypeLabel(id);
export const subjectLabel = (id: Subject) => subjects.find(x => x.id === id)!.label;
export const normalizeLevel = (id: string) => ['foundation', 'foundational', 'basic'].includes(id.toLowerCase()) ? 'beginner' : id;
export const levelLabel = (id: Level) => levels.find(x => x.id === id)!.label;

export const durationBands = [
  {id: 'short', label: 'Up to 2 months', test: (w: number) => w <= 8},
  {id: 'medium', label: 'Over 2 to 5 months', test: (w: number) => w > 8 && w <= 20},
  {id: 'long', label: 'Over 5 to 6 months', test: (w: number) => w > 20 && w <= 24},
  {id: 'extended', label: 'Over 6 months', test: (w: number) => w > 24},
] as const;
export type DurationBand = (typeof durationBands)[number]['id'];

export type Filters = {query?: string; group?: string; programType?: string; subject?: string; level?: string; duration?: string};

/**
 * Course search and filters. Text search is shared with the quick-search box and "Ask ADIVAS" (lib/course-search.ts): it forgives spacing, hyphens,
 * case, joined words, part-typed words and one wrong letter, and returns the best match first when a query is typed.
 */
export function filterCourses(list: readonly Course[], f: Filters): Course[] {
  const band = durationBands.find(b => b.id === f.duration);
  const pool = list.filter(c => {
    if (f.group && groupOf(c) !== f.group) return false;
    if (f.programType && c.programType !== f.programType) return false;
    if (f.subject && c.subject !== f.subject) return false;
    if (f.level && c.level !== normalizeLevel(f.level)) return false;
    if (band && !band.test(c.weeks)) return false;
    return true;
  });
  if (!f.query || !f.query.trim()) return pool;
  const strict = searchCourses(pool, f.query, {loose: false}).items;
  if (strict.length) return strict;
  // Nothing matched every word: drop filler words ("for", "the") and search again for the rest.
  const rest = keywords(f.query).join(' ');
  return rest ? searchCourses(pool, rest, {loose: false}).items : strict;
}

/** Related programmes: same subject, nearest level rank first. Used for "where next" suggestions. */
export function relatedCourses(course: Course, limit = 3): Course[] {
  const rank = (l: Level) => levels.find(x => x.id === l)!.rank;
  return publicCourses
    .filter(c => c.id !== course.id && c.subject === course.subject)
    .sort((a, b) => Math.abs(rank(a.level) - rank(course.level)) - Math.abs(rank(b.level) - rank(course.level)) || a.title.localeCompare(b.title))
    .slice(0, limit);
}
