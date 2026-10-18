import {courses, levelLabel, subjectLabel} from './taxonomy';

/**
 * Data for the school home page's "Ask ADIVAS", skill map and "Try it" sections. Every goal maps to real catalogue
 * programmes (a test checks each id exists), so a suggested path never names a course we do not offer.
 */
export type Goal = {key: string; label: string; match: string; ids: [string, string, string]; build: string};
export const goals: Goal[] = [
  {key: 'kids', label: 'AI for my child (8–12)', match: 'kid|child|son|daughter|age 8|age 9|age 10|age 11|age 12|young', ids: ['ai-explorers-kids', 'computer-basics', 'ai-creative-coding-teens'], build: 'a "Guess My Drawing" AI game'},
  {key: 'teen', label: 'School student into AI', match: 'teen|school|class|plus two|\\+2|12th|10th|student', ids: ['ai-creative-coding-teens', 'python-foundation-programming-foundation-with-python', 'generative-ai'], build: 'a chatbot and a simple prediction model'},
  {key: 'data', label: 'Data analyst', match: 'data|analyst|analytics|power ?bi|excel|dashboard|report', ids: ['advanced-excel-power-bi', 'data-analytics-power-bi', 'ai-business-data-analysis'], build: 'an AI-assisted business dashboard'},
  {key: 'ai', label: 'AI / ML engineer', match: 'ai engineer|ai developer|machine learning|\\bml\\b|data scien|build ai|work in ai|career in ai', ids: ['python-foundation-programming-foundation-with-python', 'ai-machine-learning', 'ai-agents-builder'], build: 'a tested AI agent that uses tools safely'},
  {key: 'dev', label: 'Software developer', match: 'develop|software|full ?stack|web|coder|coding|program|app', ids: ['python-foundation-programming-foundation-with-python', 'python-full-stack-genai', 'ai-agents-builder'], build: 'a deployed full-stack app with GenAI'},
  {key: 'lead', label: 'Manager or business owner', match: 'manag|leader|owner|business|entrepreneur|shop|startup', ids: ['ai-productivity', 'ai-for-managers', 'ai-workflow-automation'], build: 'a ranked AI use-case plan and a pilot'},
  {key: 'fin', label: 'Accounts & finance', match: 'account|finance|tally|gst|\\bca\\b|audit|book ?keep', ids: ['tally-prime-gst', 'ai-for-finance', 'advanced-excel-power-bi'], build: 'AI-checked invoices and a reconciliation pack'},
  {key: 'mkt', label: 'Marketing & sales', match: 'market|sales|social|brand|content|seo|digital marketing', ids: ['ai-productivity', 'ai-for-sales-marketing', 'ai-content-design'], build: 'a measured AI-assisted campaign'},
  {key: 'hr', label: 'HR & recruitment', match: '\\bhr\\b|recruit|people|talent|hiring', ids: ['ai-productivity', 'ai-for-hr', 'ai-workflow-automation'], build: 'a fair, AI-supported hiring workflow'},
  {key: 'teach', label: 'Teacher or trainer', match: 'teach|trainer|faculty|lecturer|tutor', ids: ['ai-productivity', 'ai-for-teachers', 'ai-content-design'], build: 'checked AI teaching materials'},
  {key: 'cloud', label: 'Cloud engineer', match: 'cloud|devops|aws|azure|server|linux', ids: ['linux-administration', 'cloud-devops', 'ai-security-reliability'], build: 'a monitored cloud deployment'},
  {key: 'sec', label: 'Cybersecurity', match: 'cyber|security|hack|network', ids: ['dchnw', 'cyber-security', 'ai-security-reliability'], build: 'a security review of an AI app'},
];

/** The goal for a typed sentence: the first specific match (a role or audience), then a bare mention of AI as the last resort. */
export function matchGoal(list: Goal[], text: string): Goal | null {
  return list.find(g => new RegExp(g.match, 'i').test(text)) ?? (/\b(ai|artificial intelligence)\b/i.test(text) ? list.find(g => g.key === 'ai') ?? null : null);
}

/** The programmes on the skill map: AI first (around the centre), other subjects on the outer ring. */
export const mapAI = ['ai-explorers-kids', 'ai-creative-coding-teens', 'generative-ai', 'ai-machine-learning', 'ai-agents-builder', 'ai-for-managers', 'ai-for-finance', 'ai-productivity'];
export const mapOther = ['computer-basics', 'tally-prime-gst', 'cyber-security', 'cloud-devops', 'mern-full-stack', 'advanced-excel-power-bi'];

export type HomeCourse = {id: string; title: string; level: string; subject: string; weeks: number; hours: number; summary: string; ai: boolean};
export function homeCourses(): Record<string, HomeCourse> {
  const out: Record<string, HomeCourse> = {};
  for (const c of courses) out[c.id] = {id: c.id, title: c.title, level: levelLabel(c.level), subject: subjectLabel(c.subject), weeks: c.weeks, hours: c.hours, summary: c.summary.replace(/ Proposed programme;.*$/, ''), ai: c.subject === 'ai-data' || /\b(AI|GenAI|Generative|Machine Learning)\b/.test(c.title)};
  return out;
}
export const allHomeIds = () => [...new Set([...goals.flatMap(g => g.ids), ...mapAI, ...mapOther])];
