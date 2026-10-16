// Rebuilds the weekly plan, modules, outcomes, tools and assessment of Computer Basics, TallyPrime and GST, and Business Accounting from the
// institute's curriculum document (a .docx). The lesson, project-sample and question content already in each file is kept. Output stays "draft":
// an academic reviewer approves it in the content studio. Usage:  node scripts/build-curriculum.mjs "<path to the .docx>"
import {execFileSync} from 'node:child_process';
import {readFileSync, writeFileSync} from 'node:fs';

const docx = process.argv[2]; if (!docx) { console.error('Give the path to the curriculum .docx'); process.exit(1); }
const xml = execFileSync('unzip', ['-p', docx, 'word/document.xml'], {maxBuffer: 50_000_000}).toString('utf8');
const lines = xml.replace(/<\/w:p>/g, '\n').replace(/<w:tab\/>/g, '\t').replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').split('\n').map(l => l.trim()).filter(Boolean);
const clean = s => s.replace(/\s*\[S\d+(?:,\s*S\d+)*\]/g, '').replace(/\s+/g, ' ').trim();   // the research source tags stay in the document, not in learner-facing text

// ---- modules: "C01 Title" / "4 hours | Theory 2 | Practical 2" / Topics / Practical work / Evidence of learning
const mods = {};
for (let i = 0; i < lines.length; i++) {
  const h = /^([CTB]\d{2}) (.+)$/.exec(lines[i]), m = h && /^(\d+) hours\s*\|\s*Theory (\d+)\s*\|\s*Practical (\d+)$/.exec(lines[i + 1] || '');
  if (!m) continue;
  const grab = label => { const l = lines.slice(i + 2, i + 6).find(x => x.startsWith(label + ' ')); return l ? clean(l.slice(label.length + 1)) : ''; };
  mods[h[1]] = {code: h[1], title: h[2], hours: +m[1], theory: +m[2], practical: +m[3], topics: grab('Topics'), practicalWork: grab('Practical work'), evidence: grab('Evidence of learning')};
}
const codes = Object.keys(mods); if (codes.length !== 32) throw new Error(`expected 32 modules in the document, found ${codes.length}`);
for (const c of codes) if (!mods[c].topics || !mods[c].practicalWork || !mods[c].evidence) throw new Error('incomplete module ' + c);

const sentences = t => t.split(/(?<=[.!?])\s+(?=[A-Z])/).map(s => s.trim()).filter(s => s.length > 3);
const hoursOf = cs => cs.reduce((n, c) => n + mods[c].hours, 0);
function weekFor(n, module, cs, outcomes, extra = {}) {
  const ms = cs.map(c => mods[c]);
  return {n, module, title: ms.map(m => `${m.code} ${m.title}`).join(' · '), theory: ms.flatMap(m => [`${m.code} ${m.title}: ${m.hours} hours (theory ${m.theory}, practical ${m.practical}).`, ...sentences(m.topics)]),
    lab: ms.map(m => `${m.code}: ${m.practicalWork}`).join(' '), homework: 'Optional home practice, in addition to the guided hours: repeat this week\'s practical task with a fresh set of fictional data, then list two things you would do differently next time.',
    deliverable: `Saved practical files for ${cs.join(' and ')}, filed in your portfolio with the source documents they came from.`, outcomes,
    checkpoint: ms.map(m => `${m.code} evidence of learning: ${m.evidence}`).join(' ') + (extra.checkpoint ? ' ' + extra.checkpoint : '')};
}

// ---- the plan: weeks follow module boundaries (hours per week vary), at the document's five-days-a-week pace of two-hour sessions
const CB = [['C01', 'C02'], ['C03', 'C04'], ['C05'], ['C06'], ['C07', 'C08', 'C09'], ['C10', 'C11', 'C12']];
const TA = [['T01'], ['T02'], ['T03'], ['T04'], ['T05'], ['T06'], ['T07'], ['T08'], ['T09', 'T10'], ['T11', 'T12']];
const BX = [['B01'], ['B02'], ['B03'], ['B04'], ['B05'], ['B06'], ['B07'], ['B08']];
const check = (plan, total, name) => { const h = hoursOf(plan.flat()); if (h !== total) throw new Error(`${name}: weeks add up to ${h} hours, the document says ${total}`); };
check(CB, 60, 'Computer Basics'); check(TA, 100, 'TallyPrime and GST'); check(TA.concat(BX), 180, 'Business Accounting');

const cbOut = [['O1'], ['O3', 'O4'], ['O2'], ['O2'], ['O2', 'O3', 'O4'], ['O4', 'O1', 'O2', 'O3']];
const taOut = [['O1'], ['O1'], ['O1'], ['O1'], ['O3'], ['O3'], ['O2'], ['O3', 'O2'], ['O3', 'O4'], ['O4', 'O1', 'O2', 'O3']];
const bxOut = [['O6'], ['O5'], ['O5'], ['O7', 'O5'], ['O6'], ['O7'], ['O8', 'O7'], ['O5', 'O6', 'O7', 'O8']];
const cbWeeks = CB.map((cs, i) => weekFor(i + 1, ['M1', 'M1', 'M2', 'M2', 'M3', 'M4'][i], cs, cbOut[i], i === 5 ? {checkpoint: 'Final practical: a fresh 90-minute office assignment, a ten-minute viva on two decisions, then 20 minutes of feedback and correction.'} : {}));
const taWeeks = TA.map((cs, i) => weekFor(i + 1, ['M1', 'M1', 'M2', 'M2', 'M3', 'M3', 'M4', 'M4', 'M5', 'M5'][i], cs, taOut[i], i === 9 ? {checkpoint: 'Final independent practical (four hours): 30 unseen transactions, bank and GST exceptions, reports and a saved backup, then a viva. No real return, payment or portal submission is required.'} : {}));
const bxWeeks = BX.map((cs, i) => weekFor(11 + i, ['M6', 'M7', 'M7', 'M8', 'M8', 'M9', 'M9', 'M10'][i], cs, bxOut[i], i === 7 ? {checkpoint: 'Final four-hour business accounting practical, a 30-minute viva and portfolio and interview practice. Judged on a fresh case, without relying on AI answers.'} : {}));
const baWeeks = [...taWeeks.map(w => ({...w, outcomes: w.outcomes.map(o => 'O' + (+o.slice(1)))})), ...bxWeeks];

const mod = (id, title, objective, weeks) => ({id, title, objective, weeks});
const cbMods = [mod('M1', 'Computer, Windows, internet and email', 'Operate a workstation, manage and back up files, search reliably and share work with the right permissions.', [1, 2]), mod('M2', 'Documents and spreadsheets', 'Prepare readable business documents and a checked office spreadsheet with working formulas.', [3, 4]), mod('M3', 'Presentations, digital services and safety', 'Present clearly, use online services and payments safely and recognise common scams.', [5]), mod('M4', 'Responsible AI, troubleshooting and capstone', 'Review AI outputs against sources, troubleshoot sensibly and complete an independent office assignment.', [6])];
const taMods = [mod('M1', 'Accounting foundations and TallyPrime setup', 'Trace source documents to balanced books and set up a company with correct groups, ledgers and opening balances.', [1, 2]), mod('M2', 'Daily vouchers and inventory', 'Record routine vouchers with controls and follow the purchase-to-sales and stock flow without double counting.', [3, 4]), mod('M3', 'GST concepts and GST in TallyPrime', 'Classify supplies, check credit eligibility and enter correctly treated GST documents.', [5, 6]), mod('M4', 'Reconciliation, GST returns and IMS', 'Reconcile bank, receivables, payables and purchase records to the portal data and prepare draft return work.', [7, 8]), mod('M5', 'Reports, e-invoicing, automation and capstone', 'Produce month-end reports, understand e-invoice and e-way bill workflows and complete the trading company case.', [9, 10])];
const baMods = [...taMods.map(m => ({...m})), mod('M6', 'Excel for accounting', 'Clean, match and summarise accounting data in a workbook whose totals reconcile and refresh.', [11]), mod('M7', 'Payables and receivables', 'Control procurement, billing, collections and settlements with traceable evidence.', [12, 13]), mod('M8', 'Month end, TDS and payroll', 'Close a month with supported adjustments and prepare TDS and payroll working papers for the right period.', [14, 15]), mod('M9', 'Management reports and cloud accounting', 'Forecast cash, report margin and budget variances and compare a cloud accounting workflow with TallyPrime.', [16, 17]), mod('M10', 'Business accounting capstone', 'Complete the three-month SME case, explain unresolved items and present the work honestly.', [18])];

const out = (...xs) => xs.map((text, i) => ({id: 'O' + (i + 1), text}));
const cbOutcomes = out('Operate a workstation and organise, recover and back up files independently.', 'Prepare a readable business document, a checked spreadsheet and a short presentation.', 'Use email, shared files, online forms and meetings with appropriate access permissions.', 'Recognise common digital scams and review simple AI outputs against reliable sources.');
const taOutcomes = out('Create a correctly configured company and maintain routine accounting and inventory records.', 'Allocate receipts and payments, reconcile bank statements and review outstanding balances.', 'Create correctly treated GST documents and prepare draft return and ITC reconciliation work.', 'Produce basic financial reports, maintain an exception log and restore a working backup.');
const baOutcomes = [...taOutcomes.map(o => ({...o, text: 'TallyPrime block: ' + o.text})), ...[
  'Complete routine purchase, billing, payable, receivable and month-end processes with supporting evidence.', 'Build Excel reconciliations and prepare payroll and TDS working papers for the correct period.',
  'Explain profit, cash, ageing, costs and budget differences through checked management reports.', 'Use a cloud accounting workflow and review AI extraction without losing accounting control.'].map((text, i) => ({id: 'O' + (i + 5), text}))];

const proj = (title, problem, tasks, sampleInput, expectedOutput, rubric, extension) => ({title, problem, tasks, sampleInput, expectedOutput, rubric, extension});
const cbProject = proj('Office assistant capstone', 'Act as an office assistant for a fictional training centre. Organise the supplied files, create a one-page letter and a PDF, update a 30-row fee or expense register, calculate totals, apply an IF formula, filter a category and create a simple chart. Prepare three short slides, draft a handover email and apply view-only sharing to the final folder. Identify one unsafe email and correct one misleading AI suggestion.',
  ['Organise the supplied files into a clear folder structure and make a separate backup.', 'Write a one-page letter and export it to a readable PDF.', 'Update a 30-row fee or expense register with totals, an IF formula, a filter and a chart.', 'Prepare three short slides and draft the handover email with the correct attachment.', 'Apply view-only sharing to the final folder, identify the unsafe email and correct the misleading AI suggestion.'],
  'A folder of fictional files, a 30-row register, a short brief and a set of sample emails supplied by the trainer.', 'An organised folder with a backup, a letter and PDF, a correct register and chart, three slides, an accurate handover email, controlled sharing and a short note on the two safety decisions.',
  [{criterion: 'File organisation and backup', weight: 10}, {criterion: 'Document and PDF quality', weight: 20}, {criterion: 'Spreadsheet accuracy and working formulas', weight: 30}, {criterion: 'Communication and sharing', weight: 15}, {criterion: 'Safety and source checking', weight: 15}, {criterion: 'Independent completion and explanation', weight: 10}],
  'Add a second register in the same workbook, link a total between the two sheets and explain how you checked it.');
const taProject = proj('Trading company case', 'Maintain the books of a fictional Madurai wholesale and retail trader with local and interstate customers and suppliers, stock, cash, bank, UPI and card receipts. The portfolio holds at least 120 varied vouchers with their source documents, a bank reconciliation, stock records and GST working papers, with seeded errors for you to find.',
  ['Create the company with opening balances, groups, ledgers, parties and stock items.', 'Enter at least 120 varied vouchers and keep the source-document register.', 'Reconcile the bank statement and explain every difference.', 'Prepare the GST working papers and the purchase-to-GSTR-2B and IMS reconciliation with an action for each difference.', 'Produce the reports, keep an exception log and save and restore a backup.'],
  'Fictional source documents, bank CSV, GST and IMS extracts and opening balances, with a trainer answer key and control totals.', 'A balanced, correctly classified set of books, reconciled reports, GST working papers, a complete exception log and a usable backup.',
  [{criterion: 'Accounting accuracy', weight: 35}, {criterion: 'GST treatment and reconciliation', weight: 25}, {criterion: 'Bank and outstanding balances', weight: 20}, {criterion: 'Reports', weight: 10}, {criterion: 'Backup and edit-history evidence', weight: 10}],
  'Add a small service business and show a SAC-based invoice and an expense purchase with the credit decision explained.');
const baProject = proj('Three-month SME portfolio', 'Build the portfolio of a fictional trader with a service department across the 180 hours: at least 180 varied transactions including the Tally block, approvals, customer and supplier reconciliations, two bank or settlement datasets, a five-employee payroll, ten TDS cases, month-end adjustments and a comparative dashboard.',
  ['Keep the Tally company backup and the source-document register.', 'Prepare payables and receivables ageing, the bank reconciliation and the Excel matching workbook.', 'Prepare draft GST and IMS work, payroll and TDS schedules and the fixed-asset and adjustment schedules.', 'Produce the trial balance, profit and loss, balance sheet and a four-week cash forecast.', 'Add the cloud-tool comparison, the audit evidence index and a one-page management note.'],
  'A clean starting dataset and seeded exception versions, with a trainer answer key and control totals.', 'A traceable accounting portfolio whose schedules tie to the books, with every difference explained.',
  [{criterion: 'Excel and data checks', weight: 20}, {criterion: 'Payables and receivables', weight: 15}, {criterion: 'Month end and statements', weight: 25}, {criterion: 'Payroll and TDS', weight: 20}, {criterion: 'Cash and management reports', weight: 10}, {criterion: 'Review trail', weight: 10}],
  'Repeat the month-end close for a second month using the refreshable workbook and explain what changed.');

const blueprints = {
  'computer-basics': {weeklyFormat: 'Module exercises and portfolio 20%, short checks during the course 15% (source checking, concepts, error correction), independent final practical 55% and a ten-minute viva 10%. Checkpoints after C04, C08 and C11 are built into those modules.', practical: 'A fresh 90-minute office assignment on the learner\'s own work: files, a letter and PDF, a 30-row register with formulas and a chart, three slides, a handover email and controlled sharing. Recommended completion: 85% attendance, all portfolio work, 70% overall and 70% in the practical.', rubric: cbProject.rubric},
  'tally-prime-gst': {weeklyFormat: 'Module practical checks 15%, company portfolio of at least 120 vouchers 20%, final independent practical 55% and viva 10%.', practical: 'A four-hour independent assessment: 30 unseen transactions (100 minutes), bank and outstanding exceptions (45), GST and IMS reconciliation outputs (40), reports and a saved backup (25), a short knowledge check (10) and a viva (20). Recommended pass: 85% attendance, complete portfolio, 70% overall and 70% on the practical.', rubric: taProject.rubric},
  'business-accounting': {weeklyFormat: 'Tally block assessment or recognised competency test 30%, extension practical checks 10%, Excel reconciliation project 15%, final business accounting practical 35% and viva 10%.', practical: 'A four-hour practical on a fresh month-end dataset: Excel matching and payables or receivables exceptions (60 minutes), adjustments and reports (60), payroll and TDS working papers (45), cash forecast and management note (45) and tie-outs and evidence (30). Recommended completion: 70% overall, 70% in each independent stage, 85% attendance and all required outputs.', rubric: baProject.rubric},
};

const plan = {
  'computer-basics': {version: '0.2', oneLineOutcome: 'Create files, documents, spreadsheets and emails and work safely online.', outcomes: cbOutcomes, modules: cbMods, weeks: cbWeeks, projects: [cbProject],
    prerequisites: ['No prior computer knowledge. Learners should be able to follow simple instructions and basic arithmetic; Tamil explanations are given where useful while common English software terms are taught.'],
    tools: ['Windows 11 (a supported operating system)', 'Current licensed Word, Excel and PowerPoint, or suitable alternatives', 'One approved cloud suite (Google Drive or OneDrive)', 'A trainer-approved AI tool used with fictional data only'],
    careerOutcomes: ['Prepares you for office-assistant and data-entry tasks.', 'Builds the digital base needed before the accounting courses.']},
  'tally-prime-gst': {version: '0.2', oneLineOutcome: 'Maintain routine books, reconcile bank and GST records and prepare draft compliance reports.', outcomes: taOutcomes, modules: taMods, weeks: taWeeks, projects: [taProject],
    prerequisites: ['File management, email, basic Excel and arithmetic. Accounting knowledge helps but is not required: T01 teaches the foundation. A learner who fails the computer entry check completes the relevant Computer Basics modules first.'],
    tools: ['TallyPrime (the institute-approved current build; Release 7.1 is the reviewed baseline)', 'Excel or a compatible spreadsheet', 'Fictional source documents, bank CSV files and GST and IMS extracts supplied by the trainer', 'A dated GST applicability and rate sheet approved by the trainer'],
    careerOutcomes: ['Prepares you for accounts-assistant and Tally-operator tasks under supervision.', 'Does not replace professional tax advice, audit or unsupervised statutory filing.']},
  'business-accounting': {version: '0.2', oneLineOutcome: 'Complete the TallyPrime and GST block and the wider business finance practice for routine accounts work.', outcomes: baOutcomes, modules: baMods, weeks: baWeeks, projects: [baProject],
    prerequisites: ['Computer Basics competence. Commerce learners and career returners are suitable; non-commerce learners use additional practice within the accounting foundation when needed. Learners who pass the Tally course can take only the 80-hour extension after a competency check.'],
    tools: ['TallyPrime (the institute-approved current build)', 'Excel with Power Query and the lookup functions used in the exercises', 'A Zoho Books training organisation or an equivalent approved cloud accounting environment', 'Fictional datasets, answer keys and control totals supplied by the trainer'],
    careerOutcomes: ['Supports junior finance and accounts-assistant roles; it does not confer CA status or GST practitioner registration.', 'No job or placement is promised.']},
};
for (const [id, p] of Object.entries(plan)) {
  const file = `content/courses/${id}.json`, base = JSON.parse(readFileSync(file, 'utf8'));
  const next = {...base, ...p, status: 'draft', assessmentBlueprint: blueprints[id], audiences: base.audiences, lessons: base.lessons.filter(l => l.week <= p.weeks.length), questions: base.questions.filter(q => q.week <= p.weeks.length)};
  writeFileSync(file, JSON.stringify(next, null, 2) + '\n');
  console.log(`${id}: ${p.weeks.length} weeks, ${p.modules.length} modules, ${p.weeks.reduce((n, w) => n + w.theory.length, 0)} theory items, ${next.questions.length} questions kept`);
}
