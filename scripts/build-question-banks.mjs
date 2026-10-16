// Converts the institute's 2026 question banks (master CSV + course mappings) into content/question-banks/<course>.json, in the shape the question bank stores.
//   node scripts/build-question-banks.mjs "/path/to/All_Course_Question_Banks_2026"
// Each course gets its own copy of a shared question (so a course's bank stays self-contained); the id is "<course>:<bank id>", which makes importing repeatable.
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs';
import {parseCsv} from './_csv.mjs';

const dir = process.argv[2];
if (!dir) { console.error('Give the question bank folder.'); process.exit(1); }
const read = f => { const t = parseCsv(readFileSync(`${dir}/master/${f}`, 'utf8')); const h = t[0].map(x => x.trim()); return t.slice(1).map(r => Object.fromEntries(h.map((k, i) => [k, (r[i] ?? '').trim()]))); };
const questions = new Map(read('master_unique_questions.csv').map(q => [q.question_id, q]));
const mappings = read('course_mappings.csv');
const COURSES = {CBAS: 'computer-basics', TPGST: 'tally-prime-gst', BACCT: 'business-accounting'};
const DIFF = {easy: 1, medium: 2, hard: 3}, SLOT = {A: 0, B: 1, C: 2, D: 3};

// module code (C01, T05, B03...) -> teaching week, read from each course's curriculum
const weekOf = {};
for (const [, id] of Object.entries(COURSES)) {
  const c = JSON.parse(readFileSync(`content/courses/${id}.json`, 'utf8')), m = {};
  for (const w of c.weeks) for (const code of (w.title + ' ' + w.theory.join(' ').slice(0, 2000)).match(/\b[A-Z]\d{2}\b/g) || []) if (!(code in m)) m[code] = w.n;
  weekOf[id] = {map: m, weeks: c.weeks.length};
}

const out = {};
for (const [code, id] of Object.entries(COURSES)) out[id] = [];
const problems = [], skipped = [];
for (const m of mappings) {
  const id = COURSES[m.course_code], q = questions.get(m.question_id);
  if (!id || !q) { problems.push(`unknown ${m.course_code} ${m.question_id}`); continue; }
  const week = weekOf[id].map[m.module_code];
  if (!week) { problems.push(`${m.question_id}: no week for module ${m.module_code} in ${id}`); continue; }
  if (!/[\u0B80-\u0BFF]/.test(q.question_ta + q.explanation_ta) || !/[\u0B80-\u0BFF]/.test(q.question_ta) || !/[\u0B80-\u0BFF]/.test(q.explanation_ta)) { skipped.push(`${id}:${q.question_id} (the Tamil question or explanation has no Tamil text)`); continue; }
  const opts = l => ['a', 'b', 'c', 'd'].map(s => q[`option_${s}_${l}`]);
  out[id].push({
    id: `${id}:${q.question_id}`, bankId: q.question_id, moduleRef: m.module_code, caseGroup: q.case_id, week, tier: 'college', type: 'mcq',
    skill: q.topic.slice(0, 60), difficulty: DIFF[q.difficulty], marks: Number(q.marks) || 1,
    en: {q: q.question_en, explain: q.explanation_en, options: opts('en')}, ta: {q: q.question_ta, explain: q.explanation_ta, options: opts('ta')},
    answer: SLOT[q.correct_option], style: q.item_style, reviewStatus: q.review_status,
  });
}
mkdirSync('content/question-banks', {recursive: true});
for (const [id, list] of Object.entries(out)) { writeFileSync(`content/question-banks/${id}.json`, JSON.stringify(list)); console.log(id, list.length); }
if (skipped.length) { writeFileSync('content/question-banks/SKIPPED.txt', skipped.join('\n') + '\n'); console.log('Skipped ' + skipped.length + ' (see content/question-banks/SKIPPED.txt)'); }
if (problems.length) { console.error(problems.slice(0, 10).join('\n'), '\n' + problems.length + ' problems'); process.exit(1); }
