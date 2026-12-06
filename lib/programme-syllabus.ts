/**
 * Session-by-session syllabus for a planned programme, in English, from the owner's trainer syllabus (Draft 1.0, Oct 2026).
 * Public text only: trainer notes and the hidden answer of each case are deliberately left out so learners cannot read the solution.
 * Add a programme by adding its code to `syllabi`.
 */
export type SyllabusSession = {n: number; week: number; title: string; objectives: string[]; flow: [string, string][]; materials: string; output: string};
export type Syllabus = {
  /** true: written by ADIVAS staff as a first draft and not yet reviewed by the lead trainer; the page says so. */
  draft?: boolean;
  intro: string;
  outcomes: string[];
  rhythm: [string, string][];
  rules: string[];
  cases: {week: number; case: string; skills: string; sessions: string}[];
  sessions: SyllabusSession[];
  assessment: {criterion: string; marks: number; looksLike: string}[];
  weighting: string;
  portfolio: string;
};

const s = (n: number, week: number, title: string, objectives: string[], flow: [string, string][], materials: string, output: string): SyllabusSession => ({n, week, title, objectives, flow, materials, output});

export const psdaSyllabus: Syllabus = {
  intro: 'We do not hand out answers. Each week you get a realistic case file: synthetic data, logs, screenshots, stakeholder statements and a few misleading clues. You write hypotheses, look for evidence with spreadsheets, SQL and Python, and explain your finding to an evidence review panel. No prior programming experience is needed: SQL and Python are taught step by step with guided practice.',
  outcomes: [
    'Write several hypotheses for one problem and decide what evidence each one needs.',
    'Examine data and logs with spreadsheets, basic SQL and basic Python.',
    'Tell a symptom from a root cause.',
    'Test AI output with a test set and sort its mistakes into types.',
    'Explain a finding with evidence, in plain language, to someone who is not technical.',
  ],
  rhythm: [
    ['First session of the week', 'Case briefing, hypothesis board, evidence plan'],
    ['Second session', 'Skill clinic (only the concept the case needs), then investigation'],
    ['Third session', 'Final investigation, evidence review panel, trainer debrief'],
  ],
  rules: [
    'Trainers teach each method on separate examples. During an investigation they guide you with questions and hints and do not reveal the case answer. After you submit, they explain the evidence and the reasoning.',
    'Every conclusion needs evidence. "I feel" is not enough.',
    'AI may be used where the task allows it, and every use is recorded in an AI audit log.',
    'Cases use synthetic data only. No real person\'s data is used.',
  ],
  cases: [
    {week: 1, case: 'Practice case: "Stock is going missing from a shop"', skills: 'Investigation method, spreadsheet basics', sessions: '1 to 3'},
    {week: 2, case: 'Case 1: "Sales are up. Why is profit down?"', skills: 'Business arithmetic, basic SQL', sessions: '4 to 6'},
    {week: 3, case: 'Case 2: "Why does the app crash only at 7 PM?"', skills: 'Logs, basic Python, debugging', sessions: '7 to 9'},
    {week: 4, case: 'Case 3: "Why do two departments report different figures?"', skills: 'Data definitions, SQL reconciliation', sessions: '10 to 12'},
    {week: 5, case: 'Case 4: "Why does the AI assistant answer some questions wrongly?"', skills: 'Checking AI output, evaluation', sessions: '13 to 15'},
    {week: 6, case: 'Final case (new for every batch; you have not seen it)', skills: 'All skills, panel defence', sessions: '16 to 18'},
  ],
  sessions: [
    s(1, 1, 'Introduction to investigating: guess versus evidence', [
      'Tell observation, hypothesis, evidence and conclusion apart',
      'Feel confirmation bias through an exercise',
      'Build a hypothesis board as a team',
    ], [['0–15', 'Welcome, programme rules and how you are assessed (including the certificate conditions)'], ['15–40', 'A mini-mystery without technology: teams solve it from six clue cards'], ['40–70', 'Concept: observation, hypothesis, evidence, conclusion; examples of bias'], ['70–105', 'Practice case briefing: stock register, billing data, staff statements; hypothesis board'], ['105–120', 'Reflection: which clue sent you the wrong way?']],
      'Clue cards, the practice case file (printed and digital), hypothesis board template, chart paper',
      'At least 3 hypotheses per team, each with the evidence it would need'),
    s(2, 1, 'Spreadsheet investigation clinic', [
      'Use sort, filter, SUM, COUNTIF and SUMIF',
      'Build a simple pivot table',
      'Compare a stock register with billing data',
    ], [['0–10', 'Recap of the hypotheses: which data do we need?'], ['10–50', 'Skill clinic on the case data: sort, filter, SUM, COUNTIF, SUMIF'], ['50–70', 'Pivot table: by item and by day'], ['70–110', 'Team investigation: test each hypothesis'], ['110–120', 'Record findings in the investigation notes']],
      'Practice case spreadsheet (stock in, stock out, bills, returns); a computer or laptop for each pair',
      'Each hypothesis marked supported, refuted or unknown'),
    s(3, 1, 'Practice case conclusion and the first evidence review panel', [
      'Present a root cause with evidence',
      'Record abandoned hypotheses honestly',
      'Practise the evidence review panel format',
    ], [['0–30', 'Final investigation and preparing the conclusion'], ['30–40', 'Investigation note format: question, hypothesis, evidence, conclusion, abandoned ideas'], ['40–100', 'Panel: each team gives 5 minutes of explanation and takes 5 minutes of questions'], ['100–120', 'Trainer debrief: the real cause and which clues misled']],
      'Panel rubric sheet, timer',
      'The practice case investigation note, the first entry in your case portfolio'),
    s(4, 2, 'Case 1 briefing: sales, cost and profit', [
      'Understand revenue, cost, gross margin, discount and returns',
      'Write hypotheses for business data',
    ], [['0–15', 'Briefing: owner statement, six months of sales data, supplier invoices'], ['15–50', 'Business basics: revenue, cost, margin; the profit of one product'], ['50–85', 'Hypothesis board: at least 5 hypotheses'], ['85–110', 'Evidence plan: which table and which column?'], ['110–120', 'Wrap-up']],
      'Case 1 file; sales, products and suppliers tables (CSV)',
      'Hypothesis board and evidence plan'),
    s(5, 2, 'SQL clinic 1: asking the data a question', [
      'Use SELECT, WHERE, ORDER BY, GROUP BY, SUM and COUNT',
      'JOIN two tables',
      'Test the Case 1 hypotheses with queries',
    ], [['0–15', 'What a database is: table, row, column (compared with a spreadsheet)'], ['15–55', 'Guided queries: SELECT, WHERE, ORDER BY, GROUP BY'], ['55–75', 'JOIN: sales with products, products with suppliers'], ['75–115', 'Team investigation: one query for each hypothesis'], ['115–120', 'Save the queries in your notes']],
      'SQLite and DB Browser for SQLite, an SQL cheat sheet',
      'At least 5 queries, each with its result',
    ),
    s(6, 2, 'Case 1 conclusion: the causes and a recommendation', [
      'Separate a problem that has several causes',
      'Show the effect of each cause in numbers',
      'Make a recommendation that can be acted on',
    ], [['0–35', 'Final investigation: how much profit does each cause explain?'], ['35–50', 'A simple chart: one chart, one message'], ['50–105', 'Panel presentations'], ['105–120', 'Debrief']],
      'Panel rubric, chart template',
      'Case 1 investigation note and a one-page report for the owner'),
    s(7, 3, 'Case 2 briefing: how an app works', [
      'Understand clients, servers, databases and scheduled jobs',
      'Know what a log is and how to read it',
      'Build a timeline of events',
    ], [['0–15', 'Briefing: user complaints, error screenshots, seven days of server logs'], ['15–45', 'App architecture: the path an order takes (diagram)'], ['45–75', 'Reading logs by hand: timestamp, level, message'], ['75–110', 'Timeline and hypotheses'], ['110–120', 'Wrap-up']],
      'Case 2 file, sample log files, architecture diagram',
      'Incident timeline and hypotheses'),
    s(8, 3, 'Python clinic: examining logs', [
      'Read a file, loop, split and use a dictionary in Python',
      'Count errors by hour',
      'Reproduce the problem in a simulated app',
    ], [['0–15', 'Why Python? A 50,000-line log cannot be read by hand'], ['15–60', 'Guided notebook: read a file, loop, split, count by hour'], ['60–80', 'Error pattern: which error, at what time, from which job'], ['80–115', 'Reproduce: raise the load on the simulated app and test'], ['115–120', 'Notes']],
      'Python (Jupyter or Google Colab), a starter notebook, a simulated app',
      'An errors-by-hour table and a record of your attempt to reproduce the problem'),
    s(9, 3, 'Case 2 conclusion: root cause and fix', [
      'Tell the root cause from the symptom',
      'Propose at least two fixes and their trade-offs',
      'Write an incident report',
    ], [['0–30', 'Final investigation'], ['30–45', 'Incident report format: what happened, why, impact, fix, prevention'], ['45–105', 'Panel presentations'], ['105–120', 'Debrief']],
      'Incident report template, panel rubric',
      'The Case 2 incident report'),
    s(10, 4, 'Case 3 briefing: one word, two meanings', [
      'Know what a data definition and a data dictionary are',
      'Follow data lineage: where data comes from and goes',
      'See how a difference in definition causes errors',
    ], [['0–15', 'Briefing: the Sales team report against the Accounts team report'], ['15–45', 'Concept: is "a sale" an order, a payment or a delivery?'], ['45–80', 'Data lineage diagram: source, process, report'], ['80–110', 'Hypotheses and evidence plan'], ['110–120', 'Wrap-up']],
      'Case 3 file, two reports, raw tables',
      'A lineage diagram and hypotheses'),
    s(11, 4, 'SQL clinic 2: reconciliation', [
      'Define what makes a record a duplicate and find repeated business keys',
      'Use a CTE (WITH)',
      'Handle dates and time zones, and reconcile two numbers',
    ], [['0–10', 'Recap of SQL clinic 1'], ['10–50', 'Duplicates (grouped counts of repeated keys), missing values and NULLs'], ['50–75', 'CTEs and date functions'], ['75–115', 'Reconciliation: explain the difference step by step'], ['115–120', 'Notes']],
      'SQLite, the Case 3 database',
      'A reconciliation table: the explained difference by cause and any remaining residual (zero, within a stated tolerance, or still under investigation)'),
    s(12, 4, 'Case 3 conclusion: a shared definition', [
      'Propose a definition that both teams can accept',
      'Explain it to a non-technical stakeholder',
    ], [['0–30', 'Draft the data dictionary'], ['30–45', 'Prepare the stakeholder role-play'], ['45–105', 'Panel: trainers play the two department heads'], ['105–120', 'Debrief']],
      'Data dictionary template, role-play cards',
      'A reconciliation report and a data dictionary'),
    s(13, 5, 'Case 4 briefing: how an AI assistant answers', [
      'Understand an LLM, a prompt and document retrieval, in simple form',
      'Know the types of AI error: made-up answers, outdated documents, retrieval misses and language mismatch',
    ], [['0–15', 'Briefing: an institute FAQ chatbot and a list of complaints'], ['15–50', 'How an AI assistant works: question, search, answer'], ['50–80', 'Live demo: one question asked in different ways: formal, casual and misspelt'], ['80–110', 'Hypotheses'], ['110–120', 'Wrap-up']],
      'A simulated FAQ chatbot built by ADIVAS, knowledge documents, a complaint log (synthetic data only)',
      'A classification of the AI errors and hypotheses'),
    s(14, 5, 'Evaluation clinic: testing an AI', [
      'Build a 20-question test set of questions asked in different ways',
      'Mark answers as correct, partly correct, wrong or declined',
      'Keep a prompt log',
    ], [['0–15', 'What makes a good test set?'], ['15–50', 'Teams build their test sets'], ['50–90', 'Run the test and record it in the evaluation sheet'], ['90–115', 'Pattern analysis: which kinds of question fail?'], ['115–120', 'Notes']],
      'Evaluation sheet template, access to the chatbot',
      'A test set and its evaluation results; the set includes tricky questions and questions with no answer'),
    s(15, 5, 'Case 4 conclusion and the Human + AI challenge round', [
      'Give the root cause and a fix',
      'Work through three rounds: alone, with AI help, and auditing another team\'s output',
    ], [['0–25', 'Root cause conclusion'], ['25–45', 'Round 1: fix a small bug on your own'], ['45–65', 'Round 2: fix the same kind of bug with AI help'], ['65–85', 'Round 3: audit another team\'s AI-assisted output'], ['85–110', 'Panel: Case 4 conclusions'], ['110–120', 'Reflection: where did AI help and where did it fail?']],
      'Challenge cards, audit checklist',
      'The Case 4 report and the first entry in your Human–AI workbook'),
    s(16, 6, 'Final case briefing', [
      'Think alone on an unseen case that needs several skills',
      'Combine individual hypotheses with a team investigation',
    ], [['0–15', 'Final case briefing (data, logs and AI output together)'], ['15–45', 'Individual hypotheses, without AI'], ['45–60', 'Compare hypotheses in the team'], ['60–115', 'Start the investigation'], ['115–120', 'Plan: who does what before the next session']],
      'The final case file',
      'An individual hypothesis sheet, used in your individual assessment'),
    s(17, 6, 'Investigation and portfolio preparation', [
      'Finish the investigation',
      'Organise your case portfolio',
    ], [['0–70', 'Investigation; trainer office hours (10 minutes per team)'], ['70–100', 'Portfolio assembly: six cases, notes, code and abandoned hypotheses'], ['100–120', 'Panel rehearsal']],
      'Portfolio template',
      'A draft of your case portfolio'),
    s(18, 6, 'The final evidence review panel', [
      'Justify the final conclusion with evidence',
      'Show your own understanding, not only the team\'s',
    ], [['0–90', 'Panel: 10 minutes per team, then about 3 minutes of individual questions for each learner'], ['90–110', 'Programme reflection and feedback form'], ['110–120', 'How the certificate criteria work; introduction to the field-pilot programme']],
      'Final rubric, feedback form',
      'Your final case portfolio and your panel score'),
  ],
  assessment: [
    {criterion: 'Quality of hypotheses', marks: 15, looksLike: 'Several testable hypotheses; you do not cling to one'},
    {criterion: 'Choosing the right evidence', marks: 20, looksLike: 'Clear on which data proves what; you spot the misleading clue'},
    {criterion: 'Technical execution', marks: 25, looksLike: 'Queries, code and analysis are correct and you can explain each one'},
    {criterion: 'How well your conclusion is supported', marks: 15, looksLike: 'The best-supported cause, not the symptom; alternatives you ruled out, the limits of the evidence and the next test. "Not enough evidence yet" counts when it is true'},
    {criterion: 'Honest record of abandoned hypotheses', marks: 10, looksLike: 'Evidence for why each was dropped'},
    {criterion: 'Explaining clearly', marks: 15, looksLike: 'A non-technical listener understands; questions get clear answers'},
  ],
  weighting: 'Final mark: the four weekly cases 50% (12.5% each), the final case 35%, case portfolio quality 15%. The practice case is for learning only and carries no marks. Every panel uses the same 100-mark rubric.',
  portfolio: 'Your case portfolio holds six investigation records (the practice case, Cases 1 to 4 and the final case), your queries and code, the record of abandoned hypotheses, your Human–AI workbook and AI audit log, and a one-page self-assessment.',
};

import foundOss from './syllabus-drafts/found-oss.json';
import dlNlps from './syllabus-drafts/dl-nlps.json';
import amlDi from './syllabus-drafts/aml-di.json';
import paise from './syllabus-drafts/paise.json';
import eaia from './syllabus-drafts/eaia.json';
import airtDpdp from './syllabus-drafts/airt-dpdp.json';
import eaidKge from './syllabus-drafts/eaid-kge.json';
import fsJavaAi from './syllabus-drafts/fs-java-ai.json';
import fsPyAi from './syllabus-drafts/fs-py-ai.json';
import fsTsSaas from './syllabus-drafts/fs-ts-saas.json';

/** Drafts live in lib/syllabus-drafts/*.json, each marked "draft": true until the lead trainer reviews it. */
export const syllabi: Record<string, Syllabus> = {
  'FOUND-PSDA': psdaSyllabus,
  'FOUND-OSS': foundOss as unknown as Syllabus, 'AML-DI': amlDi as unknown as Syllabus, 'DL-NLPS': dlNlps as unknown as Syllabus, 'PAISE': paise as unknown as Syllabus, 'EAIA': eaia as unknown as Syllabus,
  'AIRT-DPDP': airtDpdp as unknown as Syllabus, 'EAID-KGE': eaidKge as unknown as Syllabus,
  'FS-JAVA-AI': fsJavaAi as unknown as Syllabus, 'FS-PY-AI': fsPyAi as unknown as Syllabus, 'FS-TS-SAAS': fsTsSaas as unknown as Syllabus,
};
