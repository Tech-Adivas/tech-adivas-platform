import {levels, type Course, type Level, type Subject, relatedCourses, durationLabel} from './taxonomy';

/**
 * "Discover your learning path": explainable suggestions from a visitor's answers. Pure and deterministic: the same answers always give the same suggestions,
 * each with the reasons it was suggested. It is guidance, not a decision and not a promise of any outcome. Nothing is stored.
 */
export type Stage = 'school' | 'college' | 'professional';
export type Knowledge = 'new' | 'some' | 'confident';
export type DurationPref = 'any' | 'short' | 'medium' | 'long';
export type Goal = 'first-job' | 'upskill' | 'business' | 'study' | 'explore';
export type Answers = {stage: Stage; interests: Subject[]; knowledge: Knowledge; duration: DurationPref; skills: string[]; goal: Goal};
export type Suggestion = {course: Course; score: number; reasons: string[]};

export const KNOWLEDGE: {id: Knowledge; label: string; hint: string}[] = [
  {id: 'new', label: 'I am new to this', hint: 'Start from the basics'},
  {id: 'some', label: 'I know a little', hint: 'I have tried it before'},
  {id: 'confident', label: 'I am fairly confident', hint: 'I want to go deeper'},
];
export const STAGES: {id: Stage; label: string}[] = [{id: 'school', label: 'School student'}, {id: 'college', label: 'College student or graduate'}, {id: 'professional', label: 'Working professional'}];
export const DURATIONS: {id: DurationPref; label: string}[] = [{id: 'any', label: 'No preference'}, {id: 'short', label: 'Up to 2 months'}, {id: 'medium', label: 'Over 2 to 5 months'}, {id: 'long', label: 'More than 5 months'}];
export const GOALS: {id: Goal; label: string}[] = [{id: 'first-job', label: 'Prepare for a first job'}, {id: 'upskill', label: 'Improve skills for my current work'}, {id: 'business', label: 'Use technology in my own business'}, {id: 'study', label: 'Prepare for further study'}, {id: 'explore', label: 'Explore and decide later'}];
/** Practical skills a visitor can say they want; each matches words in a programme's title, summary and topics. */
export const SKILLS: {id: string; label: string; words: string[]}[] = [
  {id: 'excel', label: 'Excel and spreadsheets', words: ['excel', 'spreadsheet']}, {id: 'python', label: 'Python', words: ['python']}, {id: 'sql', label: 'SQL and databases', words: ['sql', 'database']},
  {id: 'powerbi', label: 'Dashboards and Power BI', words: ['power bi', 'dashboard']}, {id: 'web', label: 'Web development', words: ['react', 'html', 'web', 'frontend', 'mern']}, {id: 'ai', label: 'AI tools and prompts', words: ['ai ', 'generative', 'prompt', 'machine learning']},
  {id: 'accounts', label: 'Tally and GST', words: ['tally', 'gst', 'accounting']}, {id: 'cad', label: 'AutoCAD and drawing', words: ['autocad', 'cad', 'drawing', '3d']}, {id: 'network', label: 'Networking and security', words: ['network', 'security', 'hardware']},
  {id: 'cloud', label: 'Cloud and Linux', words: ['cloud', 'linux', 'devops']}, {id: 'office', label: 'Word and PowerPoint', words: ['word', 'powerpoint', 'office']}, {id: 'career', label: 'Resume and interviews', words: ['resume', 'interview', 'communication']},
];

const allowed: Record<Knowledge, Level[]> = {new: ['beginner'], some: ['beginner', 'intermediate'], confident: ['intermediate', 'advanced', 'professional']};
const schoolExcluded = new Set(['advanced-diploma', 'advanced-specialisation', 'corporate', 'career-accelerator']);
/** Programmes offered to school students: not advanced, and not an advanced diploma, specialisation, corporate or career-accelerator programme. Shared by the finder and the catalogue's audience filter. */
export const suitsSchool = (c: Course) => !schoolExcluded.has(c.programType) && levels.find(x => x.id === c.level)!.rank <= 3;
const rank = (l: Level) => levels.find(x => x.id === l)!.rank;
const inBand = (w: number, d: DurationPref) => d === 'any' || (d === 'short' ? w <= 8 : d === 'medium' ? w > 8 && w <= 20 : w > 20);
const text = (c: Course) => ` ${c.title} ${c.summary} ${c.topics.join(' ')} `.toLowerCase();

export function suggest(all: readonly Course[], a: Answers, limit = 4): Suggestion[] {
  // Prerequisites: a newcomer is never offered more than beginner level, and nobody is offered more than one level above what they know.
  const ceiling = a.knowledge === 'new' ? rank('beginner') : Math.max(...allowed[a.knowledge].map(rank)) + (a.knowledge === 'some' ? 0 : 1);
  const pool = all.filter(c => rank(c.level) <= ceiling && !(a.stage === 'school' && !suitsSchool(c)) && (a.interests.length === 0 || a.interests.includes(c.subject)));
  const words = a.skills.flatMap(id => SKILLS.find(s => s.id === id)?.words ?? []);
  const out: Suggestion[] = pool.map(c => {
    const reasons: string[] = []; let score = 0;
    if (a.interests.includes(c.subject)) { score += 4; reasons.push('Matches the subject area you picked.'); }
    if (allowed[a.knowledge].includes(c.level)) { score += 3; reasons.push(`${levels.find(l => l.id === c.level)!.label} level suits someone who ${a.knowledge === 'new' ? 'is new to the subject' : a.knowledge === 'some' ? 'knows a little' : 'is fairly confident'}.`); }
    else if (Math.abs(rank(c.level) - Math.max(...allowed[a.knowledge].map(rank))) === 1 || Math.abs(rank(c.level) - Math.min(...allowed[a.knowledge].map(rank))) === 1) { score += 1; reasons.push('One level away from your starting point, so it may be a stretch or a step back.'); }
    if (a.duration !== 'any') { if (inBand(c.weeks, a.duration)) { score += 2; reasons.push(`${durationLabel(c.weeks)} fits the length you prefer.`); } else score -= 1; }
    const hit = words.filter(w => text(c).includes(w)); const uniq = [...new Set(hit)].slice(0, 2);
    if (uniq.length) { score += Math.min(4, uniq.length * 2); reasons.push(`Covers what you want to practise: ${uniq.map(w => w.trim()).join(', ')}.`); }
    if (a.goal === 'first-job' && ['career-accelerator', 'diploma', 'professional-certificate'].includes(c.programType)) { score += 1; reasons.push('A structured programme with a project, suited to preparing for a first job.'); }
    if (a.goal === 'upskill' && c.weeks <= 12) { score += 1; reasons.push('Short enough to fit alongside work.'); }
    if (a.goal === 'explore' && rank(c.level) <= 2) { score += 1; reasons.push('A gentle way to explore the subject.'); }
    return {course: c, score, reasons};
  });
  return out.filter(s => s.score > 0).sort((x, y) => y.score - x.score || rank(x.course.level) - rank(y.course.level) || x.course.title.localeCompare(y.course.title)).slice(0, limit);
}

/** What to study after a programme: same subject, one or two levels up, shortest first. */
export function studyNext(c: Course, limit = 2): Course[] {
  return relatedCourses(c, 8).filter(x => rank(x.level) > rank(c.level)).sort((a, b) => rank(a.level) - rank(b.level) || a.weeks - b.weeks).slice(0, limit);
}
