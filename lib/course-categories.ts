/** The learning-goal categories the course catalogue is browsed by. Every public course belongs to exactly one (tests/course-categories.test.mjs checks). */
export type CategoryId = 'software' | 'genai' | 'data' | 'work' | 'young';
export const categories: {id: CategoryId; label: string; short: string; blurb: string; ids: readonly string[]}[] = [
  {id: 'software', short: 'Software & Cloud', label: 'Software, Cloud & DevOps', blurb: 'Build, test and deploy real applications', ids: ['java-full-stack-ai', 'python-full-stack-genai', 'mern-full-stack', 'frontend-development-with-ai', 'cloud-devops']},
  {id: 'genai', short: 'Generative AI', label: 'Generative AI & Agents', blurb: 'Prompts, retrieval, agents and AI apps you can trust', ids: ['generative-ai', 'forward-deployed-ai-engineering', 'ai-agents-builder', 'rag-quality-evaluation', 'ai-prompt-engineering', 'ai-workflow-automation', 'ai-security-reliability']},
  {id: 'data', short: 'Data & ML', label: 'Data, Analytics & ML', blurb: 'From spreadsheets and SQL to models and dashboards', ids: ['ai-machine-learning', 'data-science', 'data-analytics-power-bi', 'ai-business-data-analysis', 'ops-supply-chain-analytics']},
  {id: 'work', short: 'AI for Work', label: 'AI for Work & Careers', blurb: 'Use AI well in your role, and prepare for interviews', ids: ['ai-productivity', 'ai-everyday-basics', 'ai-for-managers', 'ai-for-finance', 'ai-for-sales-marketing', 'ai-for-hr', 'ai-for-teachers', 'digital-marketing', 'ai-mock-interview']},
  {id: 'young', short: 'Young Learners', label: 'Young Learners (8–17)', blurb: 'Safe, hands-on first steps with AI and code', ids: ['ai-explorers-kids', 'ai-creative-coding-teens']},
];
export const categoryOf = (courseId: string): CategoryId | undefined => categories.find(c => c.ids.includes(courseId))?.id;
