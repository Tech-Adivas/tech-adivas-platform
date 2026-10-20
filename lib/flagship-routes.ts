import {courses, levelLabel, type Course} from './taxonomy';

/**
 * Flagship learning routes: groupings of EXISTING catalogue programmes into a sensible order for one kind of learner.
 * A route is guidance, not a new programme: it never invents courses, durations or fees. Lengths and weekly effort are worked out
 * from each programme's published weeks and hours; projects, checkpoints and prerequisites come from the course content files.
 * Every course id is checked by tests/flagship-routes.test.mjs.
 */
export type RouteStep = {course: string; role: 'start' | 'core' | 'option'; why: string};
export type FlagshipRoute = {
  id: string; title: string; short: string;
  audiences: Audience[];            // who the route is written for (see lib/audiences.ts)
  learner: string;                  // intended learner, plain words
  startingKnowledge: string;        // what you need before the first step
  capability: string;               // realistic target capability after the required steps
  notThis: string;                  // what the route does NOT make you, said plainly
  steps: RouteStep[];
  language: string;                 // teaching language and Tamil support, as actually available
  careerScope: string;              // which career support applies
};
export type Audience = 'child' | 'college' | 'career' | 'upgrade' | 'restart' | 'business';

const ENGLISH_ONLY = 'Taught in English. Practice questions and explanations are in English.';
const SCHOOL_TAMIL = 'Taught in English. School-level practice questions, quizzes and explanations can also be switched to Tamil.';

export const flagshipRoutes: FlagshipRoute[] = [
  {
    id: 'ai-digital-explorer-kids', title: 'AI and Digital Explorer for Children', short: 'Ages 8–12: safe, creative first steps with computers and AI.',
    audiences: ['child'],
    learner: 'Children aged 8 to 12, with a parent or guardian involved.',
    startingKnowledge: 'Can read simple English instructions and use a mouse or touch screen. No computer experience needed.',
    capability: 'Uses a computer and simple AI tools safely, explains in their own words what AI can and cannot do, and finishes small creative projects with a trainer.',
    notThis: 'This is exploration for children. It is not a programming qualification.',
    steps: [
      {course: 'ai-explorers-kids', role: 'start', why: 'Age-appropriate introduction to AI through games and pictures, with safe-use habits.'},
      {course: 'computer-basics', role: 'option', why: 'Adds everyday computer confidence: files, typing, browsing and staying safe online.'},
    ],
    language: SCHOOL_TAMIL,
    careerScope: 'No career services: progress notes for parents and guidance on what to learn next.',
  },
  {
    id: 'school-ai-coding', title: 'School AI and Coding Foundations', short: 'Ages 13–17: creative coding, then real Python.',
    audiences: ['child'],
    learner: 'School students aged 13 to 17 who want to make things with code and AI.',
    startingKnowledge: 'Comfortable using a computer. No coding experience needed.',
    capability: 'Writes and explains small Python programs, uses AI tools responsibly for learning, and shows a few finished projects.',
    notThis: 'A strong foundation for later study. It does not make a learner a software or AI engineer.',
    steps: [
      {course: 'ai-creative-coding-teens', role: 'start', why: 'Creative coding and responsible AI use at a pace that suits school students.'},
      {course: 'python-foundation-programming-foundation-with-python', role: 'core', why: 'Real Python fundamentals: variables, loops, functions and files.'},
    ],
    language: SCHOOL_TAMIL,
    careerScope: 'No placement services: study and progression guidance.',
  },
  {
    id: 'software-development', title: 'Software Development for College and Career Learners', short: 'From Python basics to a full-stack application with GenAI.',
    audiences: ['college', 'career', 'restart'],
    learner: 'College students, graduates and career changers who want to build web applications.',
    startingKnowledge: 'Comfortable with a computer and English instructions. The first step teaches programming from the beginning.',
    capability: 'Builds and explains a working web application with a database and an AI feature, using version control and basic tests.',
    notThis: 'Prepares you to apply for junior roles and keep learning; it does not guarantee a developer job.',
    steps: [
      {course: 'python-foundation-programming-foundation-with-python', role: 'start', why: 'Programming fundamentals in Python, from zero.'},
      {course: 'frontend-development-with-ai', role: 'core', why: 'Responsive, accessible web interfaces with HTML, CSS and JavaScript.'},
      {course: 'python-full-stack-genai', role: 'core', why: 'One coherent back-end stack, databases, APIs and a GenAI feature in a portfolio application.'},
      {course: 'software-job-readiness-interview-training', role: 'option', why: 'Interview preparation and job-search practice once you have projects to show.'},
    ],
    language: ENGLISH_ONLY,
    careerScope: 'Placement assistance for college and working learners: resume builder, AI mock-interview practice, Skill Passport and openings shared with ADIVAS.',
  },
  {
    id: 'data-analytics-bi', title: 'Data Analytics and Business Intelligence', short: 'Excel, Power BI and AI-assisted analysis for real business questions.',
    audiences: ['college', 'career', 'upgrade', 'restart'],
    learner: 'Students, graduates and working people who report numbers in Excel and want to analyse them properly.',
    startingKnowledge: 'Basic Excel (entering data, simple formulas). No programming needed to start.',
    capability: 'Answers a defined business question with cleaned data, a Power BI dashboard, a short written summary and stated limitations.',
    notThis: 'An analyst foundation. It does not make you a data scientist.',
    steps: [
      {course: 'advanced-excel-power-bi', role: 'start', why: 'Formulas, PivotTables, Power Query and a first Power BI report.'},
      {course: 'data-analytics-power-bi', role: 'core', why: 'SQL, data modelling, DAX and dashboards built around business questions.'},
      {course: 'ai-business-data-analysis', role: 'option', why: 'Using AI to speed up analysis, with checks on every AI-produced number.'},
    ],
    language: ENGLISH_ONLY,
    careerScope: 'Placement assistance for college and working learners: resume builder, AI mock-interview practice, Skill Passport and openings shared with ADIVAS.',
  },
  {
    id: 'applied-generative-ai', title: 'Applied Generative AI and AI Development', short: 'Build and evaluate practical AI applications.',
    audiences: ['college', 'career', 'upgrade'],
    learner: 'Learners who can already program in Python and want to build AI applications.',
    startingKnowledge: 'Working Python: functions, files, JSON and calling a web API. An entry check is used before Generative AI.',
    capability: 'Builds a document assistant with model APIs, retrieval and source attribution, measures its quality, and documents its failure cases and limits.',
    notThis: 'Builds practical AI application skills. It is not a machine-learning research or AI-engineer qualification.',
    steps: [
      {course: 'python-foundation-programming-foundation-with-python', role: 'option', why: 'Only if you do not yet meet the Python entry check.'},
      {course: 'generative-ai', role: 'start', why: 'Model APIs, structured outputs, tool use, retrieval and evaluation in one guided project.'},
      {course: 'rag-quality-evaluation', role: 'core', why: 'Measuring retrieval and answer quality with evidence, not impressions.'},
      {course: 'ai-agents-builder', role: 'option', why: 'Bounded agents and workflows with approval gates, for those who want automation.'},
      {course: 'ai-security-reliability', role: 'option', why: 'Prompt injection, unsafe output handling and reliability checks for AI applications.'},
    ],
    language: ENGLISH_ONLY,
    careerScope: 'Placement assistance for college and working learners: resume builder, AI mock-interview practice, Skill Passport and openings shared with ADIVAS.',
  },
  {
    id: 'workplace-ai', title: 'Workplace AI and Productivity', short: 'Use AI confidently in everyday work, with checks.',
    audiences: ['upgrade', 'restart', 'business'],
    learner: 'Working people, managers and business owners who want to use AI tools well, without programming.',
    startingKnowledge: 'Everyday computer and email use. No programming.',
    capability: 'Runs an AI-assisted workflow for their own role, verifies the output, protects confidential data and records where a person must approve.',
    notThis: 'Practical AI use at work. No programming or model building.',
    steps: [
      {course: 'ai-productivity', role: 'start', why: 'Prompting, checking answers, privacy and everyday AI workflows.'},
      {course: 'ai-for-managers', role: 'option', why: 'For managers: choosing use cases, risks and a small pilot.'},
      {course: 'ai-for-finance', role: 'option', why: 'For accounts and finance staff.'},
      {course: 'ai-for-hr', role: 'option', why: 'For HR and recruitment.'},
      {course: 'ai-for-sales-marketing', role: 'option', why: 'For sales and marketing.'},
      {course: 'ai-for-teachers', role: 'option', why: 'For teachers and trainers.'},
      {course: 'ai-workflow-automation', role: 'option', why: 'Automating a repeated business task with human approval steps.'},
    ],
    language: ENGLISH_ONLY,
    careerScope: 'Focused on your current work; placement services are available to enrolled college and working learners on request.',
  },
  {
    id: 'tally-gst-accounting', title: 'Tally, GST and Practical Accounting', short: 'Practical books, GST entries and reconciliations in TallyPrime.',
    audiences: ['college', 'career', 'restart', 'business'],
    learner: 'Commerce students, accounts staff and small-business owners who keep or want to keep books.',
    startingKnowledge: 'Basic arithmetic and computer use. Accounting concepts are taught from the start.',
    capability: 'Records realistic practice transactions, GST entries and reconciliations in TallyPrime using synthetic data, and explains each entry.',
    notThis: 'Practical training with practice data. It is not professional tax or compliance advice.',
    steps: [
      {course: 'tally-prime-gst', role: 'start', why: 'Accounting basics, vouchers, GST and reports in TallyPrime.'},
      {course: 'business-accounting', role: 'core', why: 'Deeper practice: full sets of books, reconciliations and statements.'},
      {course: 'advanced-excel-power-bi', role: 'option', why: 'Excel and reporting skills that accounts work uses every day.'},
      {course: 'ai-for-finance', role: 'option', why: 'Using AI in finance work, with checks.'},
    ],
    language: SCHOOL_TAMIL,
    careerScope: 'Placement assistance for college and working learners: resume builder, AI mock-interview practice, Skill Passport and openings shared with ADIVAS.',
  },
  {
    id: 'cad-digital-design', title: 'CAD and Digital Design', short: 'Accurate 2D drawings, then 3D models.',
    audiences: ['college', 'career', 'restart'],
    learner: 'Engineering and diploma students, draughtspeople and anyone moving into drawing and design work.',
    startingKnowledge: 'Comfortable with a computer. Basic geometry helps; no CAD experience needed.',
    capability: 'Produces dimensioned 2D drawings and 3D models to a written brief, checked against review criteria.',
    notThis: 'Software and drawing skills. It is not an engineering or architecture qualification.',
    steps: [
      {course: 'autocad', role: 'start', why: 'AutoCAD 2D drafting, layers, dimensions and plotting.'},
      {course: '2d-3d-design', role: 'core', why: 'Moving from 2D drawings to 3D models and presentation.'},
    ],
    language: SCHOOL_TAMIL,
    careerScope: 'Placement assistance for college and working learners: resume builder, AI mock-interview practice, Skill Passport and openings shared with ADIVAS.',
  },
];

const byId = new Map<string, Course>(courses.map(c => [c.id as string, c]));
export const routeById = (id: string) => flagshipRoutes.find(r => r.id === id) ?? null;
export const routeCourse = (id: string): Course | undefined => byId.get(id);
export const routesFor = (a: Audience) => flagshipRoutes.filter(r => r.audiences.includes(a));

/** Length and effort of the steps you must take (start + core), from the published programme lengths. Options are listed separately. */
export function routeCommitment(r: FlagshipRoute) {
  const req = r.steps.filter(s => s.role !== 'option').map(s => byId.get(s.course)!).filter(Boolean);
  const weeks = req.reduce((a, c) => a + c.weeks, 0), hours = req.reduce((a, c) => a + c.hours, 0);
  const perWeek = req.map(c => Math.round(c.hours / Math.max(1, c.weeks)));
  return {weeks, hours, months: Math.round(weeks / 4 * 2) / 2, perWeekMin: Math.min(...perWeek), perWeekMax: Math.max(...perWeek), courses: req.length};
}
export const levelOf = (id: string) => { const c = byId.get(id); return c ? levelLabel(c.level) : ''; };
