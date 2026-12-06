import test from 'node:test';
import assert from 'node:assert/strict';
import {loadLib} from './load-ts.mjs';
import {newDb} from './pg-adapter.mjs';

const load = await loadLib(['rbac', 'quiz', 'question-import']);
const QI = await load('question-import'), quiz = await load('quiz'), {Denied} = await load('rbac');
const {db, pg} = await newDb();
for (const [id, role] of [['ah', 'academic_head'], ['t1', 'trainer'], ['t2', 'trainer'], ['l1', 'learner'], ['c1', 'counsellor']]) await db.prepare('INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role) VALUES(?,?,?,?,?,?,?,?,?)').bind(id, id, id + '@x.in', '9000000000', 'Madurai', 'h', 's', 1, role).run();
await pg.exec("INSERT INTO courses(id,title,category,summary,duration,fee,weeks) VALUES ('c1','Course One','x','s','8w',0,6),('c2','Course Two','x','s','8w',0,6); INSERT INTO teaching(staff_id,course_id) VALUES ('t1','c1')");
const as = (id, role) => ({id, role});
const denied = (p, status, re) => assert.rejects(p, e => e instanceof Denied && (status === undefined || e.status === status) && (!re || re.test(e.message)));
const count = async () => (await pg.query("SELECT count(*)::int n FROM questions WHERE course_id='c1'")).rows[0].n;

test('CSV parsing: quotes, commas and line breaks inside cells, doubled quotes, CRLF, BOM, blank lines, Tamil', () => {
  assert.deepEqual(QI.parseCsv('a,b,c\n1,2,3\n'), [['a', 'b', 'c'], ['1', '2', '3']]);
  assert.deepEqual(QI.parseCsv('﻿a,b\r\n"x, y","say ""hi"""\r\n\r\n"line1\nline2",ok'), [['a', 'b'], ['x, y', 'say "hi"'], ['line1\nline2', 'ok']]);
  assert.deepEqual(QI.parseCsv('தமிழ்,English\nஅ,b'), [['தமிழ்', 'English'], ['அ', 'b']]);
  assert.deepEqual(QI.parseCsv('a,,c\n'), [['a', '', 'c']]);
  assert.throws(() => QI.parseCsv('a,"unterminated\n'), /not closed/);
});

test('header and size checks give instructions, not stack traces', () => {
  assert.throws(() => QI.rowsToObjects([]), /empty/); assert.throws(() => QI.rowsToObjects([['week', 'type']]), /missing: .*question_en/);
  const big = [QI.TEMPLATE_COLUMNS, ...Array.from({length: QI.MAX_IMPORT_ROWS + 1}, () => [])]; assert.throws(() => QI.rowsToObjects(big), /at most 300/);
  assert.deepEqual(QI.rowsToObjects([[' Week ', 'TYPE', 'Question EN', 'question-ta', 'explanation_en', 'explanation_ta'], ['1', 'mcq', 'q', 'q', 'e', 'e']])[0].cells.question_ta, 'q');
});

test('the downloadable template is itself a valid file: its four example questions all pass', () => {
  const items = QI.mapRows('c1', 6, QI.rowsToObjects(QI.parseCsv(QI.templateCsv())));
  assert.equal(items.length, 4); for (const it of items) assert.deepEqual(it.errors, [], 'row ' + it.line);
  assert.deepEqual(items.map(i => i.question.type), ['mcq', 'multi', 'sequence', 'match']);
  assert.equal(items[0].question.answer, 0); assert.deepEqual(items[1].question.answer, [0, 2]); assert.equal(items[3].question.en.pairs[0].l, '.docx');
});

test('answers can be numbers or letters; every kind of mistake is explained for its row', () => {
  const base = {week: '1', level: 'college', type: 'mcq', skill: 'Saving files', difficulty: 'easy', marks: '1', question_en: 'Which key saves a file?', question_ta: 'எந்த விசை கோப்பைச் சேமிக்கும்?', explanation_en: 'Control and S saves the file.', explanation_ta: 'Control மற்றும் S சேமிக்கும்.',
    option1_en: 'Ctrl S', option2_en: 'Ctrl P', option3_en: 'Ctrl X', option1_ta: 'Ctrl S', option2_ta: 'Ctrl P', option3_ta: 'Ctrl X', answer: 'B'};
  const one = (patch) => QI.rowToQuestion('c1', 6, {...base, ...patch});
  assert.equal(one({}).question.answer, 1); assert.equal(one({answer: '3'}).question.answer, 2); assert.equal(one({type: 'single', difficulty: '3'}).question.difficulty, 3);
  const cases = [[{answer: ''}, /answer column is empty/], [{answer: '9'}, /does not point at an option/], [{answer: 'Z'}, /does not point/], [{answer: '1,2'}, /exactly one/], [{type: 'quiz'}, /not recognised/], [{week: '9'}, /Week must be a number from 1 to 6/],
    [{week: 'x'}, /Week must/], [{level: 'kid'}, /Level/], [{difficulty: '7'}, /Difficulty/], [{marks: '9'}, /Marks/], [{outcome: 'xyz'}, /Outcome/], [{question_en: 'short'}, /q and explain required/],
    [{level: 'school', question_ta: 'Not tamil at all here'}, /Tamil text required/], [{level: 'school', option3_ta: ''}, /English options but 2 Tamil/], [{level: 'school', question_ta: ''}, /need the Tamil question/], [{option3_en: 'Ctrl S'}, /duplicate options/], [{skill: ''}, /skill/]];
  for (const [patch, re] of cases) { const r = one(patch); assert.ok(!r.question && r.errors.some(e => re.test(e)), JSON.stringify(patch) + ' -> ' + r.errors.join(' | ')); }
  assert.deepEqual(one({type: 'multi', answer: 'a;c'}).question.answer, [0, 2]);
  const m = one({type: 'match', option1_en: 'a => 1', option2_en: 'b => 2', option3_en: 'c => 3', option1_ta: 'அ => 1', option2_ta: 'ஆ => 2', option3_ta: 'இ => 3', answer: ''}); assert.ok(m.question, m.errors.join()); 
  assert.ok(one({type: 'match', option1_en: 'no arrow', option2_en: 'b => 2', option3_en: 'c => 3', option1_ta: 'அ => 1', option2_ta: 'ஆ => 2', option3_ta: 'இ => 3'}).errors.some(e => /left => right/.test(e)));
});

test('a file with repeated questions flags the repeats', () => {
  const t = QI.templateCsv(), lines = t.replace('﻿', '').trimEnd().split('\r\n'), dup = [lines[0], lines[1], lines[1]].join('\r\n');
  const items = QI.mapRows('c1', 6, QI.rowsToObjects(QI.parseCsv(dup))); assert.equal(items[0].errors.length, 0); assert.match(items[1].errors[0], /more than once/);
});

test('JSON files: same checks; not-a-list and bad JSON are explained', () => {
  const q = {week: 1, tier: 'school', type: 'mcq', skill: 'Saving', difficulty: 1, marks: 1, answer: 0, en: {q: 'Which key saves a file?', explain: 'Control and S saves it.', options: ['Ctrl S', 'Ctrl P', 'Ctrl X']}, ta: {q: 'எந்த விசை சேமிக்கும்?', explain: 'Control மற்றும் S சேமிக்கும்.', options: ['Ctrl S', 'Ctrl P', 'Ctrl X']}};
  const items = QI.mapJson('c1', 6, [q, {...q, week: 99}, 'nonsense', null]); assert.equal(items[0].errors.length, 0); assert.ok(items[1].errors.length && items[2].errors.length && items[3].errors.length);
  assert.throws(() => QI.mapJson('c1', 6, {a: 1}), /list of questions/);
});

test('import: a dry run changes nothing; commit saves the valid rows as drafts with their answers; a repeat adds nothing', async () => {
  const text = QI.templateCsv().replace('Which key combination saves the current file?', 'Which key combination saves the current file today?');
  const bad = text.replace(/\r\n$/, '') + '\r\n1,college,mcq,Broken,1,1,,Too short,x,y,z,9,A,B,C,,A,B,C,,,,,,,\r\n';
  const dry = await quiz.importQuestions(db, as('ah', 'academic_head'), 'c1', {format: 'csv', text: bad}, false);
  assert.equal(dry.committed, false); assert.deepEqual(dry.summary, {total: 5, valid: 4, duplicates: 0, errors: 1}); assert.equal(await count(), 0, 'a dry run stores nothing');
  assert.equal(dry.rows[4].status, 'error'); assert.ok(dry.rows[4].errors.length); assert.equal(dry.rows[0].preview.type, 'mcq');
  const done = await quiz.importQuestions(db, as('ah', 'academic_head'), 'c1', {format: 'csv', text: bad}, true);
  assert.equal(done.imported, 4); assert.equal(await count(), 4);
  const saved = (await pg.query("SELECT review_status,source,created_by,type FROM questions WHERE course_id='c1' ORDER BY type")).rows; assert.ok(saved.every(r => r.review_status === 'draft' && r.source === 'authored' && r.created_by === 'ah'));
  const keys = (await pg.query("SELECT q.type,k.answer FROM question_keys k JOIN questions q ON q.id=k.question_id WHERE q.type IN ('mcq','multi') ORDER BY q.type")).rows; assert.deepEqual(keys.map(k => JSON.parse(k.answer)), [0, [0, 2]]);
  const again = await quiz.importQuestions(db, as('ah', 'academic_head'), 'c1', {format: 'csv', text: bad}, false); assert.equal(again.summary.duplicates, 4); assert.equal(again.summary.valid, 0);
  await denied(quiz.importQuestions(db, as('ah', 'academic_head'), 'c1', {format: 'csv', text: bad}, true), 400, /nothing valid/); assert.equal(await count(), 4);
});

test('import permissions: academic staff and the trainer of that course only; bad files are 400s', async () => {
  const text = QI.templateCsv();
  for (const [id, role] of [['l1', 'learner'], ['c1', 'counsellor']]) await denied(quiz.importQuestions(db, as(id, role), 'c1', {format: 'csv', text}, false), 403);
  await denied(quiz.importQuestions(db, null, 'c1', {format: 'csv', text}, false), 403);
  await denied(quiz.importQuestions(db, as('t2', 'trainer'), 'c1', {format: 'csv', text}, false), 403);            // a trainer outside the course
  await quiz.importQuestions(db, as('t1', 'trainer'), 'c1', {format: 'csv', text}, false);                           // the course's own trainer may
  await denied(quiz.importQuestions(db, as('ah', 'academic_head'), 'nope', {format: 'csv', text}, false), 404);
  await denied(quiz.importQuestions(db, as('ah', 'academic_head'), 'c1', {format: 'csv', text: '   '}, false), 400, /empty/);
  await denied(quiz.importQuestions(db, as('ah', 'academic_head'), 'c1', {format: 'csv', text: 'a,b\n1,2'}, false), 400, /header row is missing/);
  await denied(quiz.importQuestions(db, as('ah', 'academic_head'), 'c1', {format: 'json', text: '{not json'}, false), 400, /not valid JSON/);
  await denied(quiz.importQuestions(db, as('ah', 'academic_head'), 'c1', {format: 'csv', text: 'x'.repeat(1_500_000)}, false), 400, /too large/);
});

test('Tamil is for school students only: college and professional rows need no Tamil, school rows still do', () => {
  const english = {week: '1', type: 'mcq', skill: 'Saving files', difficulty: 'easy', marks: '1', question_en: 'Which key saves a file?', explanation_en: 'Ctrl + S saves the current file.', option1_en: 'Ctrl + S', option2_en: 'Ctrl + P', option3_en: 'Ctrl + X', answer: '1'};
  for (const level of ['college', 'professional']) {
    const r = QI.rowToQuestion('c1', 6, {...english, level});
    assert.ok(r.question, level + ': ' + r.errors.join(' | '));
    assert.equal(r.question.ta.q, r.question.en.q, 'the Tamil slot only repeats the English text');
  }
  const school = QI.rowToQuestion('c1', 6, {...english, level: 'school'});
  assert.ok(!school.question && school.errors.some(e => /need the Tamil question/.test(e)));
  assert.doesNotThrow(() => QI.rowsToObjects([['week', 'type', 'question_en', 'explanation_en'], ['1', 'mcq', 'q', 'e']]), 'the Tamil columns are no longer required in the header');
});
