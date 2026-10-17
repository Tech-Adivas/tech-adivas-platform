import {catalogue} from './catalogue';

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
  'ai-content-design': [PC, 'ai-data', 'beginner'],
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

export const courseById = (id: string) => courses.find(c => c.id === id);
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
export const programTypeLabel = (id: ProgramType) => programTypes.find(x => x.id === id)!.label;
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

export type Filters = {query?: string; programType?: string; subject?: string; level?: string; duration?: string};

/** Lower-case words only: "E-Commerce" and "e commerce" both become "e commerce". */
const norm = (t: string) => t.toLowerCase().replace(/[^a-z0-9+#]+/g, ' ').trim();
/** Alternative names people type, added to what a programme is searched by. */
const ALIASES: [RegExp, string][] = [[/\be commerce\b/, 'ecommerce online shop online selling'], [/\bmicrosoft office\b|\bms office\b/, 'msoffice ms office microsoft office'], [/\bartificial intelligence\b/, 'ai'], [/\bmachine learning\b/, 'ml'], [/\bjavascript\b/, 'js'], [/\bpower bi\b/, 'powerbi'], [/\bcyber ?security\b/, 'cybersecurity security'], [/\bautocad\b/, 'cad'], [/\bdevops\b/, 'cloud'], [/\bc\+\+\b/, 'cpp']];
/** Words and joined forms to search a programme by. */
const haystack = (c: Course) => { let h = norm(`${c.id} ${c.title} ${c.summary} ${c.topics.join(' ')}`); for (const [re, add] of ALIASES) if (re.test(h)) h += ' ' + add; return h; };

/**
 * Course search that forgives spacing, hyphens, case and joined words: "ecommerce", "e-commerce" and "e commerce" all find the same programmes,
 * and every word the person typed must appear somewhere in the programme's title, summary, topics or alternative names.
 */
export function filterCourses(list: readonly Course[], f: Filters): Course[] {
  const q = norm(f.query || ''), words = q ? q.split(' ') : [], joined = q.replace(/ /g, '');
  const band = durationBands.find(b => b.id === f.duration);
  return list.filter(c => {
    if (f.programType && c.programType !== f.programType) return false;
    if (f.subject && c.subject !== f.subject) return false;
    if (f.level && c.level !== normalizeLevel(f.level)) return false;
    if (band && !band.test(c.weeks)) return false;
    if (!q) return true;
    const h = haystack(c);
    return words.every(w => h.includes(w)) || h.replace(/ /g, '').includes(joined);
  });
}

/** Related programmes: same subject, nearest level rank first. Used for "where next" suggestions. */
export function relatedCourses(course: Course, limit = 3): Course[] {
  const rank = (l: Level) => levels.find(x => x.id === l)!.rank;
  return courses
    .filter(c => c.id !== course.id && c.subject === course.subject)
    .sort((a, b) => Math.abs(rank(a.level) - rank(course.level)) - Math.abs(rank(b.level) - rank(course.level)) || a.title.localeCompare(b.title))
    .slice(0, limit);
}
