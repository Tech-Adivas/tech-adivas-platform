import {preparedQuizPools} from './prepared-quiz-pools';
import type {Db} from '@tech-adivas-tass/platform-kit/lib/db-types';
import {Denied, audit, can, requireAcademicApprover, requirePermission, type Actor, type Permission} from '@tech-adivas-tass/platform-kit/lib/rbac';
import {gradeQuestion, seededOrder} from './grading';
import {diagramEnglishOnly, mirrorEnglishForNonSchool, validateQuestionShape} from './course-content';
import * as V from '@tech-adivas-tass/platform-kit/lib/validate';
import {mapJson, mapRows, parseCsv, rowsToObjects, type ImportItem} from './question-import';
import {Invalid, assertValid} from '@tech-adivas-tass/platform-kit/lib/invalid';
import {sharesFor, sharedWeek} from './shared-questions';
import {notify} from './notifications';

/**
 * Assessment engine. Server-authoritative: the server times attempts, shuffles, grades and decides when results are released.
 * Answer keys and explanations are never part of anything returned while an attempt is open, and snapshots are stored per attempt
 * so later edits to a question cannot change a past result.
 */
export const GRACE_MS = 30_000;
/**
 * Every quiz has exactly this many questions per attempt (the question bank behind it can hold any number; each attempt draws this many at random).
 * Outside production the size can be changed with QUIZ_QUESTIONS so tests can use small fixtures; a production server always uses 20.
 */
export const quizQuestions = (): number => { const o = process.env.NODE_ENV === 'production' ? NaN : Number(process.env.QUIZ_QUESTIONS); return Number.isInteger(o) && o >= 1 ? o : 20; };
const kinds = ['diagnostic', 'daily_practice', 'weekly', 'module_test', 'mid_course', 'final'];
const releases = ['immediate', 'after_close', 'manual'];

type Served = {qid: string; perm: number[]; q: {type: 'mcq' | 'multi' | 'sequence' | 'match'; marks: number; skill: string; tier: string; en: any; ta: any; diagram: any}; key: any};
type Graded = {qid: string; earned: number; max: number; correct: boolean; response: unknown; overridden?: boolean};

// ---- scope ---------------------------------------------------------------------------------------------------------------
export async function scoped(db: Db, actor: Actor | null, permission: Permission, courseId: string): Promise<Actor> {
  await requirePermission(db, actor, permission);
  if (actor!.role === 'trainer' && !await db.prepare('SELECT 1 AS ok FROM teaching WHERE staff_id=? AND course_id=?').bind(actor!.id, courseId).first()) throw new Denied(403, 'This course is outside your assignment.');
  return actor!;
}
const asInt = (v: unknown, min: number, max: number, what: string) => { if (typeof v !== 'number' || !Number.isInteger(v) || v < min || v > max) throw new Denied(400, `${what} must be a whole number from ${min} to ${max}.`); return v; };

// ---- question bank -------------------------------------------------------------------------------------------------------
export type QuestionInput = {courseId: string; week: number; tier: string; type: string; skill: string; difficulty: number; marks: number; en: any; ta: any; answer?: number | number[]; diagram?: any; outcome?: string; source?: 'authored' | 'ai_assisted_draft'; id?: string};

export async function createQuestion(db: Db, actor: Actor | null, rawInput: QuestionInput) {
  const input = mirrorEnglishForNonSchool(rawInput);
  await scoped(db, actor, 'questions.write', String(input.courseId));
  const course = await db.prepare('SELECT weeks FROM courses WHERE id=?').bind(input.courseId).first<{weeks: number}>();
  if (!course) throw new Denied(404, 'Course not found.');
  const errs = validateQuestionShape({id: 'new', week: input.week, tier: input.tier, type: input.type, skill: input.skill, difficulty: input.difficulty, marks: input.marks, en: input.en, ta: input.ta, answer: input.answer, diagram: input.diagram}, course.weeks);
  if (errs.length) throw new Denied(400, errs.slice(0, 3).join(' '));
  const src = V.oneOf(input.source ?? 'authored', ['authored', 'ai_assisted_draft'] as const, 'Source'), outcome = input.outcome === undefined || input.outcome === '' ? ({ok: true as const, value: ''}) : V.code(input.outcome, 1, 20, 'Outcome');
  assertValid(V.check({source: src, outcome}));
  const idCheck = input.id === undefined ? ({ok: true as const, value: crypto.randomUUID()}) : V.code(input.id, 1, 120, 'Question id');
  const id = assertValid(V.check({id: idCheck})).values.id;
  await db.batch([
    db.prepare('INSERT INTO questions(id,course_id,week,outcome,skill,tier,type,difficulty,marks,body,diagram,source,created_by,created) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
      .bind(id, input.courseId, input.week, input.outcome || '', input.skill, input.tier, input.type, input.difficulty, input.marks, JSON.stringify({en: input.en, ta: input.ta}), input.diagram ? JSON.stringify(input.diagram) : null, src.ok ? src.value : 'authored', actor!.id, Date.now()),
    db.prepare('INSERT INTO question_keys(question_id,answer) VALUES(?,?)').bind(id, JSON.stringify(input.answer ?? null)),
  ]);
  await audit(db, actor!, 'question-create', id);
  return {id};
}

/**
 * Bulk import of questions with answers from a CSV or JSON file. With commit false the file is only checked and every row's result is
 * returned; with commit true the valid rows are saved as drafts (the same review applies: a different person approves) and the rest
 * are reported. A question already in this course's bank is skipped, so uploading the same file twice adds nothing.
 */
export async function importQuestions(db: Db, actor: Actor | null, courseId: string, input: {format: unknown; text: unknown}, commit: boolean) {
  await scoped(db, actor, 'questions.write', String(courseId));
  const course = await db.prepare('SELECT weeks FROM courses WHERE id=?').bind(String(courseId)).first<{weeks: number}>();
  if (!course) throw new Denied(404, 'Course not found.');
  if (typeof input.text !== 'string' || !input.text.trim()) throw new Denied(400, 'The file is empty.');
  if (input.text.length > 1_400_000) throw new Denied(400, 'The file is too large. Split it into smaller files.');
  let items: ImportItem[];
  try {
    items = input.format === 'json' ? mapJson(courseId, Number(course.weeks), JSON.parse(input.text)) : mapRows(courseId, Number(course.weeks), rowsToObjects(parseCsv(input.text)));
  } catch (e) { throw new Denied(400, e instanceof SyntaxError ? 'The file is not valid JSON.' : (e as Error).message); }
  const norm = (type: string, stem: string) => `${type}|${stem.toLowerCase().replace(/\s+/g, ' ').trim()}`;
  const have = new Set((await db.prepare('SELECT type,body FROM questions WHERE course_id=?').bind(courseId).all<any>()).results.map(r => norm(r.type, String(JSON.parse(r.body)?.en?.q ?? ''))));
  const rows = items.map(it => {
    const inBank = !!it.question && !it.errors.length && have.has(norm(it.question.type, it.question.en.q)), inFile = it.duplicateOf !== undefined;
    const dup = inBank || inFile;
    const dupMsg = inBank ? 'Skipped: this question is already in the bank.' : it.errors[0];
    return {line: it.line, status: dup ? 'duplicate' as const : it.errors.length ? 'error' as const : 'ok' as const, errors: dup ? [dupMsg] : it.errors,
      preview: it.question ? {type: it.question.type, week: it.question.week, level: it.question.tier, skill: it.question.skill, question: it.question.en.q.slice(0, 120)} : null, question: it.question};
  });
  const good = rows.filter(r => r.status === 'ok' && r.question);
  const summary = {total: rows.length, valid: good.length, duplicates: rows.filter(r => r.status === 'duplicate').length, errors: rows.filter(r => r.status === 'error').length};
  const report = rows.map(({question: _q, ...r}) => r);
  if (!commit) return {committed: false, summary, rows: report};
  if (!good.length) throw new Denied(400, 'There is nothing valid to import. Fix the rows listed and upload the file again.');
  const stmts = good.flatMap(r => { const q = r.question!, id = crypto.randomUUID(); return [
    db.prepare('INSERT INTO questions(id,course_id,week,outcome,case_group,skill,tier,type,difficulty,marks,body,diagram,source,created_by,created) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
      .bind(id, courseId, q.week, q.outcome || '', q.caseGroup || '', q.skill, q.tier, q.type, q.difficulty, q.marks, JSON.stringify({en: q.en, ta: q.ta}), null, 'authored', actor!.id, Date.now()),
    db.prepare('INSERT INTO question_keys(question_id,answer) VALUES(?,?)').bind(id, JSON.stringify(q.answer ?? null))]; });
  await db.batch(stmts);
  await audit(db, actor!, 'question-bulk-import', `${courseId}:${good.length}`);
  return {committed: true, imported: good.length, summary: {...summary}, rows: report};
}

async function questionRow(db: Db, id: string) {
  const q = await db.prepare('SELECT id,course_id,review_status,created_by FROM questions WHERE id=?').bind(id).first<any>();
  if (!q) throw new Denied(404, 'Question not found.');
  return q;
}

export async function submitQuestionForReview(db: Db, actor: Actor | null, id: string) {
  const q = await questionRow(db, id);
  await scoped(db, actor, 'questions.write', q.course_id);
  if (q.review_status !== 'draft') throw new Denied(409, 'Only a draft can be sent for review.');
  await db.prepare("UPDATE questions SET review_status='under_review' WHERE id=?").bind(id).run();
  await audit(db, actor!, 'question-submit-review', id);
  return {ok: true};
}

/** Corrects a draft question in place (a question under review or approved must be returned to draft first). The answer key is replaced with it. */
export async function updateQuestion(db: Db, actor: Actor | null, id: string, rawInput: QuestionInput) {
  const q = await questionRow(db, id);
  await scoped(db, actor, 'questions.write', q.course_id);
  if (q.review_status !== 'draft') throw new Denied(409, 'Only a draft question can be edited. Ask a reviewer to return it to draft first.');
  const input = mirrorEnglishForNonSchool({...rawInput, courseId: q.course_id});
  const course = await db.prepare('SELECT weeks FROM courses WHERE id=?').bind(q.course_id).first<{weeks: number}>();
  const errs = validateQuestionShape({id, week: input.week, tier: input.tier, type: input.type, skill: input.skill, difficulty: input.difficulty, marks: input.marks, en: input.en, ta: input.ta, answer: input.answer, diagram: input.diagram}, Number(course?.weeks || 1));
  if (errs.length) throw new Denied(400, errs.slice(0, 3).join(' ').replace(/^question \S+[.:]?\w*:? ?/, ''));
  const outcome = input.outcome === undefined || input.outcome === '' ? ({ok: true as const, value: ''}) : V.code(input.outcome, 1, 20, 'Outcome');
  assertValid(V.check({outcome}));
  const sets = input.diagram === undefined ? '' : ',diagram=?', diag = input.diagram === undefined ? [] : [input.diagram ? JSON.stringify(input.diagram) : null];
  await db.batch([
    db.prepare(`UPDATE questions SET week=?,outcome=?,skill=?,tier=?,type=?,difficulty=?,marks=?,body=?${sets} WHERE id=? AND review_status='draft'`)
      .bind(input.week, input.outcome || '', input.skill, input.tier, input.type, input.difficulty, input.marks, JSON.stringify({en: input.en, ta: input.ta}), ...diag, id),
    db.prepare("UPDATE question_keys SET answer=? WHERE question_id=? AND EXISTS (SELECT 1 FROM questions WHERE id=? AND review_status='draft')").bind(JSON.stringify(input.answer ?? null), id, id),
  ]);
  await audit(db, actor!, 'question-update', id);
  return {ok: true};
}

/** Retires a question from the bank. It stays on record for past attempts; it is taken out of draft quiz sets, and refused while a quiz under review or in use depends on it. */
export async function archiveQuestion(db: Db, actor: Actor | null, id: string) {
  const q = await questionRow(db, id);
  await scoped(db, actor, 'questions.write', q.course_id);
  if (q.review_status === 'archived') throw new Denied(409, 'This question is already archived.');
  const used = await db.prepare("SELECT z.title FROM quiz_pool p JOIN quizzes z ON z.id=p.quiz_id WHERE p.question_id=? AND z.state IN ('under_review','approved','published') LIMIT 1").bind(id).first<{title: string}>();
  if (used) throw new Denied(409, `"${used.title}" uses this question. Archive that quiz first, or retire the question after it.`);
  await db.batch([
    db.prepare("DELETE FROM quiz_pool WHERE question_id=? AND quiz_id IN (SELECT id FROM quizzes WHERE state='draft')").bind(id),
    db.prepare("UPDATE questions SET review_status='archived' WHERE id=?").bind(id),
  ]);
  await audit(db, actor!, 'question-archive', id);
  return {ok: true};
}

/** Academic review. The reviewer must not be the author (also enforced by a database constraint). */
export async function reviewQuestion(db: Db, actor: Actor | null, id: string, approve: boolean) {
  const q = await questionRow(db, id);
  await scoped(db, actor, 'content.approve', q.course_id);
  requireAcademicApprover(actor);   // questions are approved by the academic head (super administrator as fallback)
  if (q.review_status !== 'under_review') throw new Denied(409, 'This question is not awaiting review.');
  if (q.created_by === actor!.id) throw new Denied(403, 'Another reviewer must approve your question.');
  if (approve) await db.prepare("UPDATE questions SET review_status='approved',reviewed_by=?,reviewed_at=? WHERE id=?").bind(actor!.id, Date.now(), id).run();
  else await db.prepare("UPDATE questions SET review_status='draft',reviewed_by=NULL,reviewed_at=NULL WHERE id=?").bind(id).run();
  await audit(db, actor!, approve ? 'question-approve' : 'question-reject', id);
  return {ok: true};
}

/** Staff question list. Keys are included only for people who may author or review the question. */
export type QuestionFilters = {difficulty?: string; tier?: string; skill?: string; outcome?: string};
export async function listQuestions(db: Db, actor: Actor | null, courseId: string, status?: string, f: QuestionFilters = {}) {
  await scoped(db, actor, 'questions.write', courseId);
  const rows = (await db.prepare('SELECT q.id,q.week,q.outcome,q.tier,q.type,q.skill,q.difficulty,q.marks,q.review_status,q.source,q.created_by,q.body,k.answer FROM questions q LEFT JOIN question_keys k ON k.question_id=q.id WHERE q.course_id=? ORDER BY q.week,q.id').bind(courseId).all<any>()).results;
  const own = rows.map(r => ({...r, body: JSON.parse(r.body), answer: r.answer == null ? null : JSON.parse(r.answer)}));
  const all = [...own, ...await sharedQuestions(db, courseId)];
  // How many (non-archived) quizzes each question sits in, so the bank can show where it is used.
  const ids = all.map(r => r.id), used = new Map<string, number>();
  if (ids.length) for (const u of (await db.prepare("SELECT p.question_id,count(DISTINCT p.quiz_id)::int AS n FROM quiz_pool p JOIN quizzes z ON z.id=p.quiz_id WHERE z.state<>'archived' AND p.question_id = ANY(?) GROUP BY p.question_id").bind(ids).all<any>()).results) used.set(u.question_id, Number(u.n));
  const skill = (f.skill || '').toLowerCase().trim();
  return all.map(r => ({...r, usedInQuizzes: used.get(r.id) ?? 0})).filter(r => (!status || r.review_status === status)
    && (!f.difficulty || String(r.difficulty) === String(f.difficulty)) && (!f.tier || r.tier === f.tier) && (!f.outcome || (r.outcome || '') === f.outcome) && (!skill || String(r.skill).toLowerCase().includes(skill)));
}

/** Approved questions borrowed from another course (lib/shared-questions.ts), shown under this course's week. Reviewed and edited only in their own course. */
async function sharedQuestions(db: Db, courseId: string) {
  const out: any[] = [];
  for (const share of sharesFor(courseId)) {
    const rows = (await db.prepare("SELECT q.id,q.week,q.module_ref,q.case_group,q.tier,q.type,q.skill,q.difficulty,q.marks,q.review_status,q.source,q.created_by,q.body,k.answer FROM questions q LEFT JOIN question_keys k ON k.question_id=q.id WHERE q.course_id=? AND q.review_status IN ('approved','published') ORDER BY q.week,q.id").bind(share.from).all<any>()).results;
    for (const r of rows) { const week = sharedWeek(share, r); if (week) out.push({...r, week, sourceWeek: r.week, sharedFrom: share.from, body: JSON.parse(r.body), answer: r.answer == null ? null : JSON.parse(r.answer)}); }
  }
  return out.sort((a, b) => a.week - b.week || String(a.id).localeCompare(String(b.id)));
}

// ---- quizzes -----------------------------------------------------------------------------------------------------------
export type QuizInput = {courseId: string; title: string; kind: string; week?: number; tier?: string | null; durationMinutes: number; passPercent?: number; maxAttempts?: number; poolSize: number; opens?: number; closes?: number; resultsRelease?: string};

function cleanQuiz(i: QuizInput, course: {weeks: number}, now: number) {
  const release = i.resultsRelease ?? 'after_close';
  const kind = V.oneOf(i.kind, kinds, 'Quiz kind');
  const v = assertValid(V.check({
    title: V.line(i.title, 3, 150, 'Quiz title'), kind,
    tier: i.tier ? V.oneOf(i.tier, ['school', 'college', 'professional'] as const, 'Audience level') : {ok: true as const, value: null},
    release: V.oneOf(release, releases, 'Results option'),
    week: V.integer(i.week ?? 0, 0, Number(course.weeks), 'Week'), dur: V.integer(i.durationMinutes, 1, 300, 'Time allowed'), pass: V.integer(i.passPercent ?? 50, 0, 100, 'Pass mark'),
    max: V.integer(i.maxAttempts ?? 1, kind.ok && kind.value === 'daily_practice' ? 0 : 1, 10, 'Attempts allowed'), pool: V.integer(i.poolSize ?? quizQuestions(), 1, 100, 'Questions per attempt'),
    opens: V.moment(i.opens ?? 0, 'The opening time'), closes: V.moment(i.closes ?? 0, 'The closing time', {future: true, now}),
  })).values;
  const errs: Record<string, string> = {};
  if (v.pool !== quizQuestions()) errs.pool = `Every quiz has exactly ${quizQuestions()} questions. The question bank can hold any number; each attempt draws ${quizQuestions()} of them.`;
  if (v.closes && v.opens && v.closes <= v.opens) errs.closes = 'The closing time must be after the opening time.';
  if (v.release === 'after_close' && !v.closes) errs.closes = 'This quiz shows results after it closes, so it needs a closing time.';
  if (Object.keys(errs).length) throw new Invalid(errs);
  return v;
}

export async function createQuiz(db: Db, actor: Actor | null, i: QuizInput) {
  await scoped(db, actor, 'quizzes.manage', String(i.courseId));
  const course = await db.prepare('SELECT weeks FROM courses WHERE id=?').bind(i.courseId).first<{weeks: number}>();
  if (!course) throw new Denied(404, 'Course not found.');
  const now = Date.now(), v = cleanQuiz(i, course, now), id = crypto.randomUUID();
  await db.prepare('INSERT INTO quizzes(id,course_id,title,kind,week,tier,duration_minutes,pass_percent,max_attempts,pool_size,opens,closes,results_release,created_by,created) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
    .bind(id, i.courseId, v.title, v.kind, v.week, v.tier, v.dur, v.pass, v.max, v.pool, v.opens, v.closes, v.release, actor!.id, now).run();
  await audit(db, actor!, 'quiz-create', id);
  return {id};
}

async function quizRow(db: Db, id: string) {
  const q = await db.prepare('SELECT * FROM quizzes WHERE id=?').bind(id).first<any>();
  if (!q) throw new Denied(404, 'Quiz not found.');
  return q;
}

/** How many independent questions a set offers: questions from the same case group count once. */
export const distinctUnits = (qs: {id: string; case_group?: string | null}[]) => new Set(qs.map(q => q.case_group || q.id)).size;
/** Takes `size` questions in the given order, at most one from each case group. If there are too few groups, fills up from the rest so an attempt is never short. */
export function drawQuestions<T extends {case_group?: string | null}>(source: T[], size: number, order: number[]): T[] {
  const used = new Set<string>(), out: T[] = [], rest: T[] = [];
  for (const i of order) {
    const q = source[i], g = q.case_group || '';
    if (!g || !used.has(g)) { out.push(q); if (g) used.add(g); } else rest.push(q);
    if (out.length === size) return out;
  }
  return [...out, ...rest].slice(0, size);
}

export async function setQuizPool(db: Db, actor: Actor | null, quizId: string, questionIds: string[]) {
  const quiz = await quizRow(db, quizId);
  await scoped(db, actor, 'quizzes.manage', quiz.course_id);
  if (!['draft', 'under_review'].includes(quiz.state)) throw new Denied(409, 'A published quiz cannot change its question pool.');
  if (!Array.isArray(questionIds) || questionIds.length > 500 || new Set(questionIds).size !== questionIds.length) throw new Denied(400, 'Choose distinct questions (up to 500).');
  if (questionIds.length < quizQuestions()) throw new Denied(400, `A quiz draws ${quizQuestions()} questions per attempt, so choose at least ${quizQuestions()} to draw from.`);
  const picked: {id: string; case_group: string}[] = [];
  const shares = sharesFor(quiz.course_id);
  for (const id of questionIds) {
    const q = await db.prepare('SELECT course_id,review_status,tier,case_group,week,module_ref,skill FROM questions WHERE id=?').bind(String(id)).first<any>();
    // A question belongs to this course, or is shared into it from another course at the week this course teaches it.
    const share = q && q.course_id !== quiz.course_id ? shares.find(s => s.from === q.course_id) : undefined, week = share ? sharedWeek(share, q) : null;
    if (!q || (q.course_id !== quiz.course_id && !week)) throw new Denied(400, 'Every question must belong to this quiz\'s course.');
    if (week) q.week = week;
    if (quiz.kind === 'weekly' && quiz.week > 0) {
      // A weekly quiz tests what has been taught by that week (never a later week), and a question belongs to one weekly quiz only, so week 3 never repeats a week 2 question.
      if (Number(q.week) > Number(quiz.week)) throw new Denied(400, `A question for week ${q.week} cannot be in the week ${quiz.week} quiz: it has not been taught yet.`);
      const used = await db.prepare("SELECT z.week FROM quiz_pool p JOIN quizzes z ON z.id=p.quiz_id WHERE p.question_id=? AND z.course_id=? AND z.kind='weekly' AND z.week>0 AND z.week<>? AND z.state<>'archived' LIMIT 1").bind(String(id), quiz.course_id, quiz.week).first<{week: number}>();
      if (used) throw new Denied(400, `A question you chose is already in the week ${used.week} quiz. Each weekly quiz uses its own questions, so choose different ones.`);
    }
    if (!['approved', 'published'].includes(q.review_status)) throw new Denied(400, 'Only academically approved questions can be used in a quiz.');
    if (quiz.tier && q.tier !== quiz.tier) throw new Denied(400, 'A question does not match the quiz audience tier.');
    picked.push({id: String(id), case_group: q.case_group || ''});
  }
  if (distinctUnits(picked) < quizQuestions()) throw new Denied(400, `These questions come from only ${distinctUnits(picked)} separate cases. An attempt takes at most one question from each numerical case, so choose questions from at least ${quizQuestions()} different cases.`);
  await db.batch([db.prepare('DELETE FROM quiz_pool WHERE quiz_id=?').bind(quizId), ...questionIds.map(id => db.prepare('INSERT INTO quiz_pool(quiz_id,question_id) VALUES(?,?)').bind(quizId, id))]);
  await audit(db, actor!, 'quiz-pool', quizId);
  return {ok: true, size: questionIds.length};
}

/** Changes a draft quiz's settings, including its opening and closing time (send them to change them; leave them out to keep the saved ones). The kind and audience level stay as created; the week cannot move once questions are chosen. */
export async function updateQuiz(db: Db, actor: Actor | null, quizId: string, i: {title: unknown; week?: unknown; durationMinutes: unknown; passPercent?: unknown; maxAttempts?: unknown; resultsRelease?: unknown; opens?: unknown; closes?: unknown}) {
  const quiz = await quizRow(db, quizId);
  await scoped(db, actor, 'quizzes.manage', quiz.course_id);
  if (quiz.state !== 'draft') throw new Denied(409, 'Only a draft quiz can be edited.');
  const course = (await db.prepare('SELECT weeks FROM courses WHERE id=?').bind(quiz.course_id).first<{weeks: number}>())!;
  const now = Date.now(), opens = i.opens === undefined ? Number(quiz.opens) : i.opens, closes = i.closes === undefined ? Number(quiz.closes) : i.closes;
  // The saved closing time is never silently reset: if it has passed, say exactly what to change.
  if (i.closes === undefined && Number(quiz.closes) && Number(quiz.closes) <= now) {
    const needs = (i.resultsRelease ?? quiz.results_release) === 'after_close';
    throw new Invalid({closes: `This draft's closing time (${new Date(Number(quiz.closes)).toLocaleString('en-IN')}) has already passed. Choose a new closing time in the future${needs ? ' (required, because results show after the quiz closes)' : ', or clear it to leave the quiz without an end'}.`});
  }
  const v = cleanQuiz({courseId: quiz.course_id, title: i.title as string, kind: quiz.kind, week: (i.week === undefined ? Number(quiz.week) : i.week) as number, tier: quiz.tier, durationMinutes: i.durationMinutes as number, passPercent: i.passPercent as number, maxAttempts: i.maxAttempts as number, poolSize: Number(quiz.pool_size), opens: opens as number, closes: closes as number, resultsRelease: (i.resultsRelease ?? quiz.results_release) as string}, course, now);
  if (quiz.kind === 'weekly' && !v.week) throw new Invalid({week: 'A weekly checkpoint belongs to a week. Choose which one.'});
  if (v.week !== Number(quiz.week) && await poolCount(db, quizId)) throw new Invalid({week: 'Questions are already chosen for this week. Clear the question set before changing the week.'});
  const r = await db.prepare("UPDATE quizzes SET title=?,week=?,duration_minutes=?,pass_percent=?,max_attempts=?,results_release=?,opens=?,closes=? WHERE id=? AND state='draft'").bind(v.title, v.week, v.dur, v.pass, v.max, v.release, v.opens, v.closes, quizId).run();
  if (!r.meta.changes) throw new Denied(409, 'This quiz was just sent for review by someone else.');
  await audit(db, actor!, 'quiz-update', quizId);
  return {ok: true};
}

/** Retires a quiz. Attempts and results are kept; it can no longer be assigned or started. Active batch assignments must be cancelled first. */
export async function archiveQuiz(db: Db, actor: Actor | null, quizId: string) {
  const quiz = await quizRow(db, quizId);
  await scoped(db, actor, 'quizzes.manage', quiz.course_id);
  if (quiz.state === 'archived') throw new Denied(409, 'This quiz is already archived.');
  const {n} = (await db.prepare("SELECT count(*)::int AS n FROM quiz_assignments WHERE quiz_id=? AND status='active'").bind(quizId).first<{n: number}>())!;
  if (n) throw new Denied(409, `This quiz is assigned to ${n} batch(es). Cancel those assignments on the Quizzes page first.`);
  await db.prepare("UPDATE quizzes SET state='archived' WHERE id=?").bind(quizId).run();
  await audit(db, actor!, 'quiz-archive', quizId);
  return {ok: true};
}

/**
 * Practice and certification stay apart: questions copied from the public course files (the Skill Challenge, course-page skill trial and
 * homepage samples show them with answers) are marked public practice and may never be part of a quiz that is approved or published.
 */
export const PUBLIC_PRACTICE_SQL = "(q.created_by='content-import' OR q.source='public_practice')";
export const publicPracticeInPool = async (db: Db, quizId: string) => (await db.prepare(`SELECT count(*)::int AS n FROM quiz_pool p JOIN questions q ON q.id=p.question_id WHERE p.quiz_id=? AND ${PUBLIC_PRACTICE_SQL}`).bind(quizId).first<{n: number}>())!.n;
const practiceRefusal = (n: number) => new Denied(409, `${n} question${n === 1 ? ' in this quiz is a' : 's in this quiz are'} public practice item${n === 1 ? '' : 's'}: learners can already see the answer on the website. Replace ${n === 1 ? 'it' : 'them'} with questions written for assessment.`);
const poolCount = async (db: Db, quizId: string) => (await db.prepare('SELECT count(*)::int AS n FROM quiz_pool WHERE quiz_id=?').bind(quizId).first<{n: number}>())!.n;

export async function submitQuizForReview(db: Db, actor: Actor | null, quizId: string) {
  const quiz = await quizRow(db, quizId);
  await scoped(db, actor, 'quizzes.manage', quiz.course_id);
  if (quiz.state !== 'draft') throw new Denied(409, 'Only a draft can be sent for review.');
  if (quiz.pool_size !== quizQuestions()) throw new Denied(409, `This quiz is set to ${quiz.pool_size} questions per attempt. Every quiz must have exactly ${quizQuestions()}, so create a new quiz.`);
  if (await poolCount(db, quizId) < quiz.pool_size) throw new Denied(400, 'The question pool is smaller than the number of questions per attempt.');
  { const n = await publicPracticeInPool(db, quizId); if (n) throw practiceRefusal(n); }
  await db.prepare("UPDATE quizzes SET state='under_review' WHERE id=?").bind(quizId).run();
  await audit(db, actor!, 'quiz-submit-review', quizId);
  return {ok: true};
}

/** A reviewer returns a quiz under review to draft with a reason (at least 10 characters); the author is told. */
export async function sendBackQuiz(db: Db, actor: Actor | null, quizId: string, reason: unknown) {
  const quiz = await quizRow(db, quizId);
  await scoped(db, actor, 'content.approve', quiz.course_id);
  requireAcademicApprover(actor);
  const why = V.paragraph(reason, 10, 500, 'The reason'); if (!why.ok) throw new Denied(400, why.error);
  if (quiz.state !== 'under_review') throw new Denied(409, 'This quiz is not awaiting review.');
  const r = await db.prepare("UPDATE quizzes SET state='draft',approved_by=NULL WHERE id=? AND state='under_review'").bind(quizId).run();
  if (!r.meta.changes) throw new Denied(409, 'This quiz is no longer awaiting review.');
  await audit(db, actor!, 'quiz-send-back', `${quizId}:${why.value}`);
  if (quiz.created_by) await notify(db, [quiz.created_by], {kind: 'quiz.sent_back', title: `Returned to draft: ${quiz.title}`, body: why.value, link: '/admin/questions?tab=assessments', dedupeKey: `quiz-sent-back:${quizId}:${Date.now()}`});
  return {ok: true};
}

/** The author takes their own quiz back from review to draft (for example to fix something before a reviewer looks at it). */
export async function withdrawQuiz(db: Db, actor: Actor | null, quizId: string) {
  const quiz = await quizRow(db, quizId);
  await scoped(db, actor, 'quizzes.manage', quiz.course_id);
  if (quiz.state !== 'under_review') throw new Denied(409, 'Only a quiz under review can be withdrawn.');
  if (quiz.created_by !== actor!.id) throw new Denied(403, 'Only the author can withdraw a quiz from review. A reviewer can send it back with a reason.');
  const r = await db.prepare("UPDATE quizzes SET state='draft',approved_by=NULL WHERE id=? AND state='under_review'").bind(quizId).run();
  if (!r.meta.changes) throw new Denied(409, 'This quiz is no longer awaiting review.');
  await audit(db, actor!, 'quiz-withdraw', quizId);
  return {ok: true};
}

export async function approveQuiz(db: Db, actor: Actor | null, quizId: string) {
  const quiz = await quizRow(db, quizId);
  await scoped(db, actor, 'content.approve', quiz.course_id);
  if (quiz.state !== 'under_review') throw new Denied(409, 'This quiz is not awaiting review.');
  if (quiz.created_by === actor!.id) throw new Denied(403, 'Another reviewer must approve your quiz.');
  if (await poolCount(db, quizId) < quiz.pool_size) throw new Denied(400, 'Complete the approved question set before approving this quiz.');
  { const n = await publicPracticeInPool(db, quizId); if (n) throw practiceRefusal(n); }
  await db.prepare("UPDATE quizzes SET state='approved',approved_by=? WHERE id=?").bind(actor!.id, quizId).run();
  await audit(db, actor!, 'quiz-approve', quizId);
  return {ok: true};
}

export async function publishQuiz(db: Db, actor: Actor | null, quizId: string) {
  const quiz = await quizRow(db, quizId);
  await scoped(db, actor, 'quizzes.manage', quiz.course_id);
  if (quiz.state !== 'approved') throw new Denied(409, 'Approve the quiz before publishing it.');
  if (quiz.pool_size !== quizQuestions()) throw new Denied(409, `This quiz is set to ${quiz.pool_size} questions per attempt. Every quiz must have exactly ${quizQuestions()}, so create a new quiz.`);
  if (await poolCount(db, quizId) < quiz.pool_size) throw new Denied(400, 'The question pool is smaller than the number of questions per attempt.');
  { const n = await publicPracticeInPool(db, quizId); if (n) throw practiceRefusal(n); }
  await db.prepare("UPDATE quizzes SET state='published' WHERE id=?").bind(quizId).run();
  await audit(db, actor!, 'quiz-publish', quizId);
  return {ok: true};
}

// ---- served paper (what the learner sees) ---------------------------------------------------------------------------
function present(s: Served) {
  const {type} = s.q;
  const lang = (l: any) => {
    const out: any = {q: l.q, hint: l.hint};
    if (l.scenario) out.scenario = l.scenario;
    if (type === 'mcq' || type === 'multi') out.options = s.perm.map(i => l.options[i]);
    if (type === 'sequence') out.items = s.perm.map(i => l.items[i]);
    if (type === 'match') { out.lefts = l.pairs.map((p: any) => p.l); out.rights = s.perm.map(i => l.pairs[i].r); }
    return out;
  };
  return {id: s.qid, type, marks: s.q.marks, skill: s.q.skill, tier: s.q.tier, diagram: s.q.tier === 'school' ? s.q.diagram : diagramEnglishOnly(s.q.diagram), en: lang(s.q.en), ta: s.q.tier === 'school' ? lang(s.q.ta) : null};   // Tamil is for school students only; the text is not sent to college or professional learners
}

/** Maps the learner's DISPLAYED positions back to original option indexes. */
function toOriginal(s: Served, response: unknown): unknown {
  const p = s.perm, valid = (n: unknown) => Number.isInteger(n) && (n as number) >= 0 && (n as number) < p.length;
  if (s.q.type === 'mcq') return valid(response) ? p[response as number] : undefined;
  if (!Array.isArray(response) || !response.every(valid)) return undefined;
  if (s.q.type === 'multi') return [...new Set(response as number[])].map(d => p[d]);
  if (s.q.type === 'sequence') return (response as number[]).length === p.length && new Set(response as number[]).size === p.length ? (response as number[]).map(d => p[d]) : undefined;
  return (response as number[]).length === p.length ? (response as number[]).map(d => p[d]) : undefined;   // match: chosen right option per left item
}

const itemCount = (s: Served) => (s.q.type === 'sequence' ? s.q.en.items.length : s.q.type === 'match' ? s.q.en.pairs.length : s.q.en.options?.length ?? 0);

function gradeAll(served: Served[], answers: Record<string, unknown>): Graded[] {
  return served.map(s => {
    const raw = answers[s.qid], orig = toOriginal(s, raw);
    const g = gradeQuestion({type: s.q.type, marks: s.q.marks, itemCount: itemCount(s), answer: s.key}, orig);
    return {qid: s.qid, earned: g.earned, max: s.q.marks, correct: g.correct, response: raw ?? null};
  });
}

const sum = (g: Graded[], f: (x: Graded) => number) => g.reduce((a, x) => a + f(x), 0);

// ---- learner ------------------------------------------------------------------------------------------------------------
async function learnerActor(db: Db, actor: Actor | null): Promise<Actor> {
  if (!actor) throw new Denied(403, 'Sign in to continue.');
  if (actor.role !== 'learner') throw new Denied(403, 'Quizzes are taken from a learner account.');
  return actor;
}
const enrolled = (db: Db, studentId: string, courseId: string) => db.prepare('SELECT 1 AS ok FROM enrolments e JOIN courses c ON c.id=e.course_id WHERE e.student_id=? AND e.course_id=? AND e.active=1 AND c.active=1').bind(studentId, courseId).first();

/** Graded kinds are only ever taken through an assignment from the batch's trainer. Diagnostic and practice quizzes with no assignment stay open to every enrolled learner. */
export const ASSIGNMENT_ONLY_KINDS = ['weekly', 'module_test', 'mid_course', 'final'];
type Access = {ok: boolean; assignmentId: string | null; opens: number; closes: number};
const earliest = (a: number, b: number) => (a && b ? Math.min(a, b) : a || b);

/**
 * Whether this learner may open this quiz now, and in what window. With an assignment: the learner must be an active member of an assigned
 * batch, inside the assignment's window (and the quiz's own window), and, when the assignment says "after week N", must have completed that week.
 */
async function accessFor(db: Db, studentId: string, quiz: any, now: number): Promise<Access> {
  const none: Access = {ok: false, assignmentId: null, opens: 0, closes: 0};
  const rows = (await db.prepare(`SELECT a.id,a.opens,a.closes,a.after_week FROM quiz_assignments a
      JOIN batch_members m ON m.batch_id=a.batch_id AND m.student_id=? AND m.status='active'
      JOIN batches b ON b.id=a.batch_id AND b.status <> 'cancelled'
      WHERE a.quiz_id=? AND a.status='active' ORDER BY a.created`).bind(studentId, quiz.id).all<any>()).results;
  if (!rows.length) {
    const assignedElsewhere = await db.prepare("SELECT 1 AS ok FROM quiz_assignments WHERE quiz_id=? AND status='active' LIMIT 1").bind(quiz.id).first();
    if (ASSIGNMENT_ONLY_KINDS.includes(quiz.kind) || assignedElsewhere) return none;
    return {ok: true, assignmentId: null, opens: quiz.opens, closes: quiz.closes};          // open practice, governed by the quiz's own dates
  }
  for (const a of rows) {
    const opens = Math.max(a.opens, quiz.opens), closes = earliest(a.closes, quiz.closes);
    if (opens && now < opens) continue;
    if (closes && now >= closes) continue;
    if (a.after_week > 0 && !await db.prepare('SELECT 1 AS ok FROM progress WHERE student_id=? AND lesson_id=?').bind(studentId, `wk:${quiz.course_id}:${a.after_week}`).first()) continue;
    return {ok: true, assignmentId: a.id, opens, closes};
  }
  return none;
}

export async function availableQuizzes(db: Db, actor: Actor | null) {
  const a = await learnerActor(db, actor), now = Date.now();
  const rows = (await db.prepare(`SELECT q.id,q.course_id,c.title AS course_title,q.title,q.kind,q.week,q.duration_minutes,q.max_attempts,q.pool_size,q.opens,q.closes,
      (SELECT count(*)::int FROM quiz_attempts t WHERE t.quiz_id=q.id AND t.student_id=?) AS used,
      (SELECT id FROM quiz_attempts t WHERE t.quiz_id=q.id AND t.student_id=? AND t.status='in_progress') AS open_attempt
    FROM quizzes q JOIN courses c ON c.id=q.course_id JOIN enrolments e ON e.course_id=q.course_id AND e.student_id=? AND e.active=1
    WHERE q.state='published' AND c.active=1 AND (q.opens=0 OR q.opens<=?) AND (q.closes=0 OR q.closes>?) ORDER BY q.course_id,q.week,q.title`).bind(a.id, a.id, a.id, now, now).all<any>()).results;
  const out = [];
  for (const r of rows) {
    if (!(r.open_attempt || r.max_attempts === 0 || r.used < r.max_attempts)) continue;
    const acc = await accessFor(db, a.id, {id: r.id, kind: r.kind, course_id: r.course_id, opens: r.opens, closes: r.closes}, now);
    if (acc.ok || r.open_attempt) out.push({...r, closes: acc.ok ? acc.closes : r.closes, assignment_id: acc.assignmentId});
  }
  return out;
}

async function finish(db: Db, attempt: any, answers: Record<string, unknown>, late: boolean, releaseNow: boolean) {
  const served: Served[] = JSON.parse(attempt.served), graded = gradeAll(served, answers);
  const r = await db.prepare("UPDATE quiz_attempts SET status='submitted',answers=?,graded=?,score=?,max_score=?,submitted_at=?,late=?,released=? WHERE id=? AND status='in_progress'")
    .bind(JSON.stringify(answers), JSON.stringify(graded), sum(graded, g => g.earned), sum(graded, g => g.max), Date.now(), late ? 1 : 0, releaseNow ? 1 : 0, attempt.id).run();
  return r.meta.changes > 0;
}

export async function startAttempt(db: Db, actor: Actor | null, quizId: string) {
  const a = await learnerActor(db, actor), now = Date.now();
  const quiz = await db.prepare("SELECT * FROM quizzes WHERE id=? AND state='published'").bind(quizId).first<any>();
  if (!quiz || !await enrolled(db, a.id, quiz.course_id)) throw new Denied(404, 'Quiz not found.');
  const acc = await accessFor(db, a.id, quiz, now);
  const open = await db.prepare("SELECT * FROM quiz_attempts WHERE quiz_id=? AND student_id=? AND status='in_progress'").bind(quizId, a.id).first<any>();
  if (!acc.ok && !open) throw new Denied(404, 'Quiz not found.');                                        // not assigned to this learner's batch, outside its window, or the week is not done
  if (acc.ok && acc.opens && now < acc.opens) throw new Denied(409, 'This quiz has not opened yet.');
  if (acc.ok && acc.closes && now >= acc.closes) throw new Denied(409, 'This quiz has closed.');

  if (open) {
    if (now <= open.deadline + GRACE_MS) return attemptView(open);                       // resume safely after a dropped connection
    await finish(db, open, JSON.parse(open.answers), true, quiz.results_release === 'immediate');   // expired: grade the last saved answers
    if (!acc.ok) throw new Denied(404, 'Quiz not found.');   // the window closed or the assignment was withdrawn: the expired attempt is graded, but no new one may begin
  }
  const prior = (await db.prepare('SELECT served FROM quiz_attempts WHERE quiz_id=? AND student_id=?').bind(quizId, a.id).all<any>()).results;
  if (quiz.max_attempts > 0 && prior.length >= quiz.max_attempts) throw new Denied(409, 'You have used all your attempts.');
  const seen = new Set(prior.flatMap(p => (JSON.parse(p.served) as Served[]).map(s => s.qid)));

  const pool = (await db.prepare(`SELECT q.id,q.type,q.marks,q.skill,q.tier,q.body,q.diagram,q.case_group,k.answer FROM quiz_pool p JOIN questions q ON q.id=p.question_id JOIN question_keys k ON k.question_id=q.id
      WHERE p.quiz_id=? AND q.review_status IN ('approved','published') ORDER BY q.id`).bind(quizId).all<any>()).results;
  if (pool.length < quiz.pool_size) throw new Denied(409, 'This quiz is not ready.');
  const attemptId = crypto.randomUUID();
  const fresh = pool.filter(q => !seen.has(q.id)), source = distinctUnits(fresh) >= quiz.pool_size ? fresh : pool;   // retakes prefer unseen questions
  const chosen = drawQuestions(source, quiz.pool_size, seededOrder(source.length, attemptId));
  const served: Served[] = chosen.map(q => {
    const body = JSON.parse(q.body), key = JSON.parse(q.answer);
    const n = q.type === 'sequence' ? body.en.items.length : q.type === 'match' ? body.en.pairs.length : body.en.options.length;
    return {qid: q.id, perm: seededOrder(n, attemptId + q.id), q: {type: q.type, marks: q.marks, skill: q.skill, tier: q.tier, en: body.en, ta: body.ta, diagram: q.diagram ? JSON.parse(q.diagram) : null}, key};
  });
  const deadline = Math.min(now + quiz.duration_minutes * 60_000, acc.closes || Infinity);
  try {
    await db.prepare('INSERT INTO quiz_attempts(id,quiz_id,student_id,attempt_no,started,deadline,served,assignment_id,window_closes) VALUES(?,?,?,?,?,?,?,?,?)').bind(attemptId, quizId, a.id, prior.length + 1, now, deadline, JSON.stringify(served), acc.assignmentId, acc.closes).run();
  } catch (e: any) {
    if (e?.code === '23505' || /duplicate key|one_open_attempt|quiz_attempts/i.test(String(e?.message))) {   // a second tab raced us: resume the first
      const again = await db.prepare("SELECT * FROM quiz_attempts WHERE quiz_id=? AND student_id=? AND status='in_progress'").bind(quizId, a.id).first<any>();
      if (again) return attemptView(again);
    }
    throw e;
  }
  return attemptView({id: attemptId, quiz_id: quizId, attempt_no: prior.length + 1, started: now, deadline, served: JSON.stringify(served), answers: '{}'});
}

function attemptView(a: any) {
  const served: Served[] = JSON.parse(a.served);
  return {attemptId: a.id, quizId: a.quiz_id, attemptNo: a.attempt_no, started: a.started, deadline: a.deadline, serverTime: Date.now(), answers: JSON.parse(a.answers || '{}'), questions: served.map(present)};
}

async function ownAttempt(db: Db, actor: Actor | null, attemptId: string) {
  const a = await learnerActor(db, actor);
  const row = await db.prepare('SELECT * FROM quiz_attempts WHERE id=? AND student_id=?').bind(attemptId, a.id).first<any>();
  if (!row) throw new Denied(404, 'Attempt not found.');      // same answer for "missing" and "someone else's"
  return row;
}

const cleanAnswers = (raw: unknown, served: Served[]) => {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Denied(400, 'Invalid answers.');
  const ids = new Set(served.map(s => s.qid)), out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (!ids.has(k)) continue;                                  // ignore unknown question ids
    if (typeof v === 'number' || (Array.isArray(v) && v.length <= 12 && v.every(x => typeof x === 'number'))) out[k] = v;
  }
  return out;
};

/** Autosave. Allowed only while the attempt is open and inside the server-timed window. */
export async function saveProgress(db: Db, actor: Actor | null, attemptId: string, answers: unknown) {
  const a = await ownAttempt(db, actor, attemptId);
  if (a.status !== 'in_progress') throw new Denied(409, 'This attempt has already been submitted.');
  if (Date.now() > a.deadline + GRACE_MS) throw new Denied(409, 'Time is up.');
  const clean = cleanAnswers(answers, JSON.parse(a.served));
  await db.prepare("UPDATE quiz_attempts SET answers=?,saved_at=? WHERE id=? AND status='in_progress'").bind(JSON.stringify(clean), Date.now(), attemptId).run();
  return {ok: true, savedAt: Date.now()};
}

const receipt = (a: any) => ({attemptId: a.id, status: a.status, submittedAt: a.submitted_at, late: !!a.late});

/** Idempotent: submitting twice (a network retry) returns the first submission's receipt and never grades twice. */
export async function submitAttempt(db: Db, actor: Actor | null, attemptId: string, answers?: unknown) {
  const a = await ownAttempt(db, actor, attemptId);
  if (a.status === 'submitted') return receipt(a);
  const quiz = await quizRow(db, a.quiz_id), now = Date.now(), late = now > a.deadline + GRACE_MS;
  const served: Served[] = JSON.parse(a.served);
  const effective = late ? JSON.parse(a.answers) : answers === undefined ? JSON.parse(a.answers) : cleanAnswers(answers, served);   // late: only what was saved before time ran out
  await finish(db, a, effective, late, quiz.results_release === 'immediate');
  const done = await db.prepare('SELECT * FROM quiz_attempts WHERE id=?').bind(attemptId).first<any>();
  await audit(db, {id: actor!.id, role: actor!.role}, 'quiz-submit', attemptId);
  return receipt(done);
}

export const releasedNow = (a: any, quiz: any, now = Date.now()) => { const closes = a.window_closes || quiz.closes; return !!a.released || quiz.results_release === 'immediate' || (quiz.results_release === 'after_close' && closes > 0 && now >= closes); };

const display = (s: Served, lang: 'en' | 'ta') => {   // correct answer in the learner's displayed terms
  const l = s.q[lang], p = s.perm;
  if (s.q.type === 'mcq') return l.options[s.key];
  if (s.q.type === 'multi') return (s.key as number[]).map(k => l.options[k]).join(' | ');
  if (s.q.type === 'sequence') return l.items.join(' → ');
  return l.pairs.map((x: any) => `${x.l} = ${x.r}`).join(' | ');
};

export async function getResult(db: Db, actor: Actor | null, attemptId: string) {
  const a = await ownAttempt(db, actor, attemptId);
  if (a.status !== 'submitted') throw new Denied(409, 'Submit the attempt first.');
  const quiz = await quizRow(db, a.quiz_id), base = {...receipt(a), title: quiz.title};
  if (!releasedNow(a, quiz)) return {...base, resultsAvailable: false};
  const served: Served[] = JSON.parse(a.served), graded: Graded[] = JSON.parse(a.graded), percent = a.max_score ? Math.round(100 * a.score / a.max_score) : 0;
  return {
    ...base, resultsAvailable: true, score: a.score, maxScore: a.max_score, percent, passed: a.max_score > 0 && 100 * a.score >= quiz.pass_percent * a.max_score,   // the exact comparison certification uses, so "passed" here and there always agree
   
    questions: served.map((s, i) => ({id: s.qid, skill: s.q.skill, earned: graded[i].earned, max: graded[i].max, correct: graded[i].correct, overridden: !!graded[i].overridden, yourAnswer: graded[i].response,
      tier: s.q.tier, explanation: {en: s.q.en.explain, ta: s.q.tier === 'school' ? s.q.ta.explain : null}, correctAnswer: {en: display(s, 'en'), ta: s.q.tier === 'school' ? display(s, 'ta') : null}})),
  };
}

export async function myAttempts(db: Db, actor: Actor | null) {
  const a = await learnerActor(db, actor);
  const rows = (await db.prepare('SELECT t.id,t.quiz_id,q.title,q.results_release,q.closes,t.window_closes,t.attempt_no,t.status,t.started,t.submitted_at,t.released,t.score,t.max_score FROM quiz_attempts t JOIN quizzes q ON q.id=t.quiz_id WHERE t.student_id=? ORDER BY t.started DESC').bind(a.id).all<any>()).results;
  return rows.map(r => { const ok = r.status === 'submitted' && releasedNow(r, {results_release: r.results_release, closes: r.closes}); return {id: r.id, quizId: r.quiz_id, title: r.title, attemptNo: r.attempt_no, status: r.status, started: r.started, submittedAt: r.submitted_at, resultsAvailable: ok, score: ok ? r.score : null, maxScore: ok ? r.max_score : null}; });
}

// ---- staff: release, override, analytics -----------------------------------------------------------------------------
/** Learners in the batches this person teaches for the course (trainers); academic head and administrator roles are not limited. */
const ownLearners = (actor: Actor, courseAlias = 'q.course_id') => actor.role === 'trainer'
  ? {sql: ` AND EXISTS(SELECT 1 FROM batch_members m JOIN batches b ON b.id=m.batch_id WHERE m.student_id=t.student_id AND b.course_id=${courseAlias} AND b.trainer_id=? AND m.status IN ('active','completed'))`, args: [actor.id]}
  : {sql: '', args: [] as string[]};

/** What releasing would do, so the screen can ask for confirmation: attempts affected and the batches/assignment they belong to. */
export async function releasePreview(db: Db, actor: Actor | null, quizId: string, assignmentId: string) {
  const a = await releaseTarget(db, actor, quizId, assignmentId);
  const n = (await db.prepare("SELECT count(*)::int AS n FROM quiz_attempts WHERE assignment_id=? AND status='submitted' AND released=0").bind(assignmentId).first<{n: number}>())!.n;
  const m = (await db.prepare("SELECT count(*)::int AS n FROM quiz_attempts WHERE assignment_id=? AND status='submitted' AND released=1").bind(assignmentId).first<{n: number}>())!.n;
  return {assignmentId, batch: a.code, attempts: Number(n), released: Number(m)};
}
async function releaseTarget(db: Db, actor: Actor | null, quizId: string, assignmentId: string) {
  const quiz = await quizRow(db, quizId);
  await requirePermission(db, actor, 'quizzes.assign');
  const a = assignmentId ? await db.prepare('SELECT a.id,b.trainer_id,b.code FROM quiz_assignments a JOIN batches b ON b.id=a.batch_id WHERE a.id=? AND a.quiz_id=?').bind(assignmentId, quizId).first<any>() : null;
  if (!a || (a.trainer_id !== actor!.id && !await can(db, actor, 'quizzes.manage'))) throw new Denied(404, 'Assignment not found.');
  if (await can(db, actor, 'quizzes.manage')) await scoped(db, actor, 'quizzes.manage', quiz.course_id);
  return a;
}

/** Releases submitted results for ONE assignment (one batch). It never touches other batches' attempts. */
export async function releaseResults(db: Db, actor: Actor | null, quizId: string, assignmentId?: string) {
  await requirePermission(db, actor, 'quizzes.assign');
  if (!assignmentId) throw new Denied(400, 'Choose which batch assignment to release. Results are released one assignment at a time.');
  await releaseTarget(db, actor, quizId, assignmentId);
  const r = await db.prepare("UPDATE quiz_attempts SET released=1 WHERE assignment_id=? AND status='submitted' AND released=0").bind(assignmentId).run();
  await audit(db, actor!, 'quiz-release-assignment', `${assignmentId}:${r.meta.changes}`);
  return {ok: true, released: r.meta.changes};
}

/** Takes back a manual release for one assignment. Results that show because the quiz is "immediate" or its window has closed are not affected. */
export async function unreleaseResults(db: Db, actor: Actor | null, quizId: string, assignmentId: string) {
  await releaseTarget(db, actor, quizId, String(assignmentId || ''));
  const r = await db.prepare("UPDATE quiz_attempts SET released=0 WHERE assignment_id=? AND status='submitted' AND released=1").bind(assignmentId).run();
  await audit(db, actor!, 'quiz-unrelease-assignment', `${assignmentId}:${r.meta.changes}`);
  return {ok: true, unreleased: r.meta.changes};
}

/** Staff views answer "not allowed" before looking anything up, so a signed-out or unrelated caller cannot tell which ids exist. */
async function requireStaffView(db: Db, actor: Actor | null) { if (!actor || !await can(db, actor, 'analytics.read')) throw new Denied(403); }

export async function listAttempts(db: Db, actor: Actor | null, quizId: string) {
  await requireStaffView(db, actor);
  const quiz = await quizRow(db, quizId);
  const who = await scoped(db, actor, 'analytics.read', quiz.course_id), own = ownLearners(who, '?');
  return (await db.prepare(`SELECT t.id,s.name,t.attempt_no,t.status,t.submitted_at,t.late,t.score,t.max_score FROM quiz_attempts t JOIN students s ON s.id=t.student_id WHERE t.quiz_id=?${own.sql} ORDER BY t.started DESC LIMIT 500`).bind(quizId, ...(own.args.length ? [quiz.course_id, ...own.args] : [])).all()).results;
}

/** Trainer/academic override of a single question's marks. A reason is mandatory, the original grade is kept in mark_overrides. */
export async function overrideMarks(db: Db, actor: Actor | null, attemptId: string, questionId: string, marks: unknown, reason: unknown) {
  const a = await db.prepare('SELECT t.*,q.course_id FROM quiz_attempts t JOIN quizzes q ON q.id=t.quiz_id WHERE t.id=?').bind(attemptId).first<any>();
  if (!a) throw new Denied(404, 'Attempt not found.');
  const who = await scoped(db, actor, 'grades.override', a.course_id);
  if (who.role === 'trainer' && !await db.prepare("SELECT 1 AS ok FROM batch_members m JOIN batches b ON b.id=m.batch_id WHERE m.student_id=? AND b.course_id=? AND b.trainer_id=? AND m.status IN ('active','completed')").bind(a.student_id, a.course_id, who.id).first()) throw new Denied(403, 'This learner is not in one of your batches.');
  if (a.status !== 'submitted') throw new Denied(409, 'Only submitted attempts can be adjusted.');
  const why = V.paragraph(reason, 10, 500, 'The reason'); if (!why.ok) throw new Denied(400, why.error);
  const graded: Graded[] = JSON.parse(a.graded), g = graded.find(x => x.qid === questionId);
  if (!g) throw new Denied(404, 'Question not in this attempt.');
  if (typeof marks !== 'number' || !Number.isInteger(marks) || marks < 0 || marks > g.max) throw new Denied(400, `Marks must be from 0 to ${g.max}.`);
  const before = g.earned; g.earned = marks; g.overridden = true;
  await db.batch([
    db.prepare('UPDATE quiz_attempts SET graded=?,score=? WHERE id=?').bind(JSON.stringify(graded), sum(graded, x => x.earned), attemptId),
    db.prepare('INSERT INTO mark_overrides(id,attempt_id,question_id,marks,reason,by_user,created) VALUES(?,?,?,?,?,?,?)').bind(crypto.randomUUID(), attemptId, questionId, marks, why.value, actor!.id, Date.now()),
  ]);
  await audit(db, actor!, 'mark-override', `${attemptId}:${questionId}`, {from: before, to: marks, reason: why.value});
  return {ok: true};
}

/** One submitted attempt as staff see it: each question with what the learner answered, the correct answer and the marks, so a mark can be adjusted with a reason. */
export async function staffAttempt(db: Db, actor: Actor | null, attemptId: string) {
  await requireStaffView(db, actor);
  const a = await db.prepare('SELECT t.*,q.course_id,q.title,q.pass_percent,s.name AS learner FROM quiz_attempts t JOIN quizzes q ON q.id=t.quiz_id JOIN students s ON s.id=t.student_id WHERE t.id=?').bind(attemptId).first<any>();
  if (!a) throw new Denied(404, 'Attempt not found.');
  const who = await scoped(db, actor, 'analytics.read', a.course_id);
  if (who.role === 'trainer' && !await db.prepare("SELECT 1 AS ok FROM batch_members m JOIN batches b ON b.id=m.batch_id WHERE m.student_id=? AND b.course_id=? AND b.trainer_id=? AND m.status IN ('active','completed')").bind(a.student_id, a.course_id, who.id).first()) throw new Denied(404, 'Attempt not found.');
  if (a.status !== 'submitted') return {id: a.id, learner: a.learner, title: a.title, attempt_no: Number(a.attempt_no), status: a.status, questions: []};
  const served: Served[] = JSON.parse(a.served), graded: Graded[] = JSON.parse(a.graded);
  const said = (s: Served, r: unknown): string => {
    try {
      const l = s.q.en, p = s.perm;
      if (r === null || r === undefined) return '(no answer)';
      if (s.q.type === 'mcq') return typeof r === 'number' ? String(l.options[p[r]]) : '(no answer)';
      if (s.q.type === 'multi') return Array.isArray(r) && r.length ? r.map((i: number) => l.options[p[i]]).join(' | ') : '(no answer)';
      if (s.q.type === 'sequence') return Array.isArray(r) && r.length ? r.map((i: number) => l.items[p[i]]).join(' → ') : '(no answer)';
      return Array.isArray(r) && r.length ? r.map((ri: number, li: number) => `${l.pairs[li]?.l} = ${l.pairs[p[ri]]?.r}`).join(' | ') : '(no answer)';
    } catch { return '(not shown)'; }
  };
  return {id: a.id, learner: a.learner, title: a.title, attempt_no: Number(a.attempt_no), status: a.status, late: Number(a.late) > 0, score: Number(a.score), max_score: Number(a.max_score), pass_percent: Number(a.pass_percent),
    questions: served.map((s, i) => ({id: s.qid, type: s.q.type, skill: s.q.skill, text: String(s.q.en.q ?? ''), earned: graded[i].earned, max: graded[i].max, correct: graded[i].correct, overridden: !!graded[i].overridden, yourAnswer: said(s, graded[i].response), correctAnswer: display(s, 'en')}))};
}

/** Question-level analytics: how many got it right, and which wrong answers were most common (by original option index). */
export async function quizAnalytics(db: Db, actor: Actor | null, quizId: string) {
  await requireStaffView(db, actor);
  const quiz = await quizRow(db, quizId);
  const who = await scoped(db, actor, 'analytics.read', quiz.course_id), own = ownLearners(who, '?');
  const attempts = (await db.prepare(`SELECT t.served,t.graded,t.score,t.max_score FROM quiz_attempts t WHERE t.quiz_id=? AND t.status='submitted'${own.sql}`).bind(quizId, ...(own.args.length ? [quiz.course_id, ...own.args] : [])).all<any>()).results;
  const by: Record<string, {skill: string; text: string; options: string[] | null; asked: number; correct: number; wrong: Record<string, number>}> = {};
  for (const t of attempts) {
    const served: Served[] = JSON.parse(t.served), graded: Graded[] = JSON.parse(t.graded);
    served.forEach((s, i) => {
      const e = (by[s.qid] ||= {skill: s.q.skill, text: String(s.q.en?.q ?? ''), options: Array.isArray(s.q.en?.options) ? s.q.en.options : null, asked: 0, correct: 0, wrong: {}});
      e.asked++; if (graded[i].correct) e.correct++;
      else if (s.q.type === 'mcq' && typeof graded[i].response === 'number') { const orig = String(s.perm[graded[i].response as number]); e.wrong[orig] = (e.wrong[orig] || 0) + 1; }
    });
  }
  const scores = attempts.map(t => (t.max_score ? t.score / t.max_score : 0));
  return {attempts: attempts.length, averagePercent: scores.length ? Math.round(100 * scores.reduce((a, b) => a + b, 0) / scores.length) : null,
    questions: Object.entries(by).map(([id, e]) => ({id, skill: e.skill, text: e.text, asked: e.asked, percentCorrect: Math.round(100 * e.correct / e.asked), commonWrongOptions: Object.entries(e.wrong).sort((x, y) => y[1] - x[1]).slice(0, 2).map(([option, count]) => ({option: Number(option), count, text: e.options?.[Number(option)] ?? null}))}))};
}

/** Courses a staff member may author assessments for: trainers see their assigned courses; academic and admin roles see all active courses. */
export async function staffCourses(db: Db, actor: Actor | null) {
  if (!actor || !(await can(db, actor, 'questions.write') || await can(db, actor, 'quizzes.manage'))) throw new Denied(403);
  if (actor.role === 'trainer') return (await db.prepare('SELECT c.id,c.title,c.weeks FROM courses c JOIN teaching t ON t.course_id=c.id WHERE t.staff_id=? AND c.active=1 ORDER BY c.title').bind(actor.id).all()).results;
  return (await db.prepare('SELECT id,title,weeks FROM courses WHERE active=1 ORDER BY title').all()).results;
}

export async function listQuizzes(db: Db, actor: Actor | null, courseId: string) {
  await scoped(db, actor, 'quizzes.manage', courseId);
  const quizzes = (await db.prepare('SELECT q.id,q.title,q.kind,q.week,q.tier,q.state,q.pool_size,q.pass_percent,q.duration_minutes,q.max_attempts,q.results_release,q.opens,q.closes,q.created_by,(SELECT count(*)::int FROM quiz_pool p WHERE p.quiz_id=q.id) AS pool FROM quizzes q WHERE q.course_id=? ORDER BY q.created DESC').bind(courseId).all<any>()).results;
  const inPool = quizzes.length ? (await db.prepare('SELECT quiz_id,question_id FROM quiz_pool WHERE quiz_id = ANY(?)').bind(quizzes.map(q => q.id)).all<any>()).results : [];
  return quizzes.map(q => ({...q, poolIds: inPool.filter(p => p.quiz_id === q.id).map(p => p.question_id), preparedPoolIds: preparedQuizPools[q.id]?.courseId === courseId ? preparedQuizPools[q.id].questionIds : []}));   // the chosen questions, so the picker can show them ticked
}

export {can};
