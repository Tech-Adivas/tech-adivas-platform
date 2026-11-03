import type {Db} from './db-types';
import {Denied, audit, can, requirePermission, type Actor, type Permission} from './rbac';
import {gradeQuestion, seededOrder} from './grading';
import {validateQuestionShape} from './course-content';

/**
 * Assessment engine. Server-authoritative: the server times attempts, shuffles, grades and decides when results are released.
 * Answer keys and explanations are never part of anything returned while an attempt is open, and snapshots are stored per attempt
 * so later edits to a question cannot change a past result.
 */
export const GRACE_MS = 30_000;
const kinds = ['diagnostic', 'daily_practice', 'weekly', 'module_test', 'mid_course', 'final'];
const releases = ['immediate', 'after_close', 'manual'];

type Served = {qid: string; perm: number[]; q: {type: 'mcq' | 'multi' | 'sequence' | 'match'; marks: number; skill: string; tier: string; en: any; ta: any; diagram: any}; key: any};
type Graded = {qid: string; earned: number; max: number; correct: boolean; response: unknown; overridden?: boolean};

// ---- scope ---------------------------------------------------------------------------------------------------------------
async function scoped(db: Db, actor: Actor | null, permission: Permission, courseId: string): Promise<Actor> {
  await requirePermission(db, actor, permission);
  if (actor!.role === 'trainer' && !await db.prepare('SELECT 1 AS ok FROM teaching WHERE staff_id=? AND course_id=?').bind(actor!.id, courseId).first()) throw new Denied(403, 'This course is outside your assignment.');
  return actor!;
}
const asInt = (v: unknown, min: number, max: number, what: string) => { if (typeof v !== 'number' || !Number.isInteger(v) || v < min || v > max) throw new Denied(400, `${what} must be a whole number from ${min} to ${max}.`); return v; };

// ---- question bank -------------------------------------------------------------------------------------------------------
export type QuestionInput = {courseId: string; week: number; tier: string; type: string; skill: string; difficulty: number; marks: number; en: any; ta: any; answer?: number | number[]; diagram?: any; outcome?: string; source?: 'authored' | 'ai_assisted_draft'; id?: string};

export async function createQuestion(db: Db, actor: Actor | null, input: QuestionInput) {
  await scoped(db, actor, 'questions.write', String(input.courseId));
  const course = await db.prepare('SELECT weeks FROM courses WHERE id=?').bind(input.courseId).first<{weeks: number}>();
  if (!course) throw new Denied(404, 'Course not found.');
  const errs = validateQuestionShape({id: 'new', week: input.week, tier: input.tier, type: input.type, skill: input.skill, difficulty: input.difficulty, marks: input.marks, en: input.en, ta: input.ta, answer: input.answer, diagram: input.diagram}, course.weeks);
  if (errs.length) throw new Denied(400, errs.slice(0, 3).join(' '));
  const id = input.id || crypto.randomUUID();
  await db.batch([
    db.prepare('INSERT INTO questions(id,course_id,week,outcome,skill,tier,type,difficulty,marks,body,diagram,source,created_by,created) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
      .bind(id, input.courseId, input.week, input.outcome || '', input.skill, input.tier, input.type, input.difficulty, input.marks, JSON.stringify({en: input.en, ta: input.ta}), input.diagram ? JSON.stringify(input.diagram) : null, input.source || 'authored', actor!.id, Date.now()),
    db.prepare('INSERT INTO question_keys(question_id,answer) VALUES(?,?)').bind(id, JSON.stringify(input.answer ?? null)),
  ]);
  await audit(db, actor!, 'question-create', id);
  return {id};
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

/** Academic review. The reviewer must not be the author (also enforced by a database constraint). */
export async function reviewQuestion(db: Db, actor: Actor | null, id: string, approve: boolean) {
  const q = await questionRow(db, id);
  await scoped(db, actor, 'content.approve', q.course_id);
  if (q.review_status !== 'under_review') throw new Denied(409, 'This question is not awaiting review.');
  if (q.created_by === actor!.id) throw new Denied(403, 'Another reviewer must approve your question.');
  if (approve) await db.prepare("UPDATE questions SET review_status='approved',reviewed_by=?,reviewed_at=? WHERE id=?").bind(actor!.id, Date.now(), id).run();
  else await db.prepare("UPDATE questions SET review_status='draft',reviewed_by=NULL,reviewed_at=NULL WHERE id=?").bind(id).run();
  await audit(db, actor!, approve ? 'question-approve' : 'question-reject', id);
  return {ok: true};
}

/** Staff question list. Keys are included only for people who may author or review the question. */
export async function listQuestions(db: Db, actor: Actor | null, courseId: string, status?: string) {
  await scoped(db, actor, 'questions.write', courseId);
  const rows = (await db.prepare('SELECT id,week,tier,type,skill,difficulty,marks,review_status,source,created_by,body FROM questions WHERE course_id=? ORDER BY week,id').bind(courseId).all<any>()).results;
  return rows.filter(r => !status || r.review_status === status).map(r => ({...r, body: JSON.parse(r.body)}));
}

// ---- quizzes -----------------------------------------------------------------------------------------------------------
export type QuizInput = {courseId: string; title: string; kind: string; week?: number; tier?: string | null; durationMinutes: number; passPercent?: number; maxAttempts?: number; poolSize: number; opens?: number; closes?: number; resultsRelease?: string};

export async function createQuiz(db: Db, actor: Actor | null, i: QuizInput) {
  await scoped(db, actor, 'quizzes.manage', String(i.courseId));
  if (!await db.prepare('SELECT id FROM courses WHERE id=?').bind(i.courseId).first()) throw new Denied(404, 'Course not found.');
  if (typeof i.title !== 'string' || i.title.trim().length < 3 || i.title.length > 150) throw new Denied(400, 'Give the quiz a title.');
  if (!kinds.includes(i.kind)) throw new Denied(400, 'Unknown quiz kind.');
  if (i.tier && !['school', 'college', 'professional'].includes(i.tier)) throw new Denied(400, 'Unknown audience tier.');
  const release = i.resultsRelease ?? 'after_close';
  if (!releases.includes(release)) throw new Denied(400, 'Unknown results release option.');
  const dur = asInt(i.durationMinutes, 1, 300, 'Duration'), pass = asInt(i.passPercent ?? 50, 0, 100, 'Pass mark'), max = asInt(i.maxAttempts ?? 1, 1, 10, 'Attempts'), pool = asInt(i.poolSize, 1, 100, 'Questions per attempt');
  const opens = i.opens ?? 0, closes = i.closes ?? 0;
  if (closes && opens && closes <= opens) throw new Denied(400, 'The closing time must be after the opening time.');
  if (release === 'after_close' && !closes) throw new Denied(400, '"After close" release needs a closing time.');
  const id = crypto.randomUUID();
  await db.prepare('INSERT INTO quizzes(id,course_id,title,kind,week,tier,duration_minutes,pass_percent,max_attempts,pool_size,opens,closes,results_release,created_by,created) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
    .bind(id, i.courseId, i.title.trim(), i.kind, i.week ?? 0, i.tier ?? null, dur, pass, max, pool, opens, closes, release, actor!.id, Date.now()).run();
  await audit(db, actor!, 'quiz-create', id);
  return {id};
}

async function quizRow(db: Db, id: string) {
  const q = await db.prepare('SELECT * FROM quizzes WHERE id=?').bind(id).first<any>();
  if (!q) throw new Denied(404, 'Quiz not found.');
  return q;
}

export async function setQuizPool(db: Db, actor: Actor | null, quizId: string, questionIds: string[]) {
  const quiz = await quizRow(db, quizId);
  await scoped(db, actor, 'quizzes.manage', quiz.course_id);
  if (!['draft', 'under_review'].includes(quiz.state)) throw new Denied(409, 'A published quiz cannot change its question pool.');
  if (!Array.isArray(questionIds) || !questionIds.length || questionIds.length > 500 || new Set(questionIds).size !== questionIds.length) throw new Denied(400, 'Choose between 1 and 500 distinct questions.');
  for (const id of questionIds) {
    const q = await db.prepare('SELECT course_id,review_status,tier FROM questions WHERE id=?').bind(String(id)).first<any>();
    if (!q || q.course_id !== quiz.course_id) throw new Denied(400, 'Every question must belong to this quiz\'s course.');
    if (!['approved', 'published'].includes(q.review_status)) throw new Denied(400, 'Only academically approved questions can be used in a quiz.');
    if (quiz.tier && q.tier !== quiz.tier) throw new Denied(400, 'A question does not match the quiz audience tier.');
  }
  await db.batch([db.prepare('DELETE FROM quiz_pool WHERE quiz_id=?').bind(quizId), ...questionIds.map(id => db.prepare('INSERT INTO quiz_pool(quiz_id,question_id) VALUES(?,?)').bind(quizId, id))]);
  await audit(db, actor!, 'quiz-pool', quizId);
  return {ok: true, size: questionIds.length};
}

const poolCount = async (db: Db, quizId: string) => (await db.prepare('SELECT count(*)::int AS n FROM quiz_pool WHERE quiz_id=?').bind(quizId).first<{n: number}>())!.n;

export async function submitQuizForReview(db: Db, actor: Actor | null, quizId: string) {
  const quiz = await quizRow(db, quizId);
  await scoped(db, actor, 'quizzes.manage', quiz.course_id);
  if (quiz.state !== 'draft') throw new Denied(409, 'Only a draft can be sent for review.');
  if (await poolCount(db, quizId) < quiz.pool_size) throw new Denied(400, 'The question pool is smaller than the number of questions per attempt.');
  await db.prepare("UPDATE quizzes SET state='under_review' WHERE id=?").bind(quizId).run();
  await audit(db, actor!, 'quiz-submit-review', quizId);
  return {ok: true};
}

export async function approveQuiz(db: Db, actor: Actor | null, quizId: string) {
  const quiz = await quizRow(db, quizId);
  await scoped(db, actor, 'content.approve', quiz.course_id);
  if (quiz.state !== 'under_review') throw new Denied(409, 'This quiz is not awaiting review.');
  if (quiz.created_by === actor!.id) throw new Denied(403, 'Another reviewer must approve your quiz.');
  await db.prepare("UPDATE quizzes SET state='approved',approved_by=? WHERE id=?").bind(actor!.id, quizId).run();
  await audit(db, actor!, 'quiz-approve', quizId);
  return {ok: true};
}

export async function publishQuiz(db: Db, actor: Actor | null, quizId: string) {
  const quiz = await quizRow(db, quizId);
  await scoped(db, actor, 'quizzes.manage', quiz.course_id);
  if (quiz.state !== 'approved') throw new Denied(409, 'Approve the quiz before publishing it.');
  if (await poolCount(db, quizId) < quiz.pool_size) throw new Denied(400, 'The question pool is smaller than the number of questions per attempt.');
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
  return {id: s.qid, type, marks: s.q.marks, skill: s.q.skill, tier: s.q.tier, diagram: s.q.diagram, en: lang(s.q.en), ta: lang(s.q.ta)};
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

export async function availableQuizzes(db: Db, actor: Actor | null) {
  const a = await learnerActor(db, actor), now = Date.now();
  const rows = (await db.prepare(`SELECT q.id,q.course_id,c.title AS course_title,q.title,q.kind,q.week,q.duration_minutes,q.max_attempts,q.pool_size,q.opens,q.closes,
      (SELECT count(*)::int FROM quiz_attempts t WHERE t.quiz_id=q.id AND t.student_id=?) AS used,
      (SELECT id FROM quiz_attempts t WHERE t.quiz_id=q.id AND t.student_id=? AND t.status='in_progress') AS open_attempt
    FROM quizzes q JOIN courses c ON c.id=q.course_id JOIN enrolments e ON e.course_id=q.course_id AND e.student_id=? AND e.active=1
    WHERE q.state='published' AND c.active=1 AND (q.opens=0 OR q.opens<=?) AND (q.closes=0 OR q.closes>?) ORDER BY q.course_id,q.week,q.title`).bind(a.id, a.id, a.id, now, now).all<any>()).results;
  return rows.filter(r => r.open_attempt || r.used < r.max_attempts);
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
  if (quiz.opens && now < quiz.opens) throw new Denied(409, 'This quiz has not opened yet.');
  if (quiz.closes && now >= quiz.closes) throw new Denied(409, 'This quiz has closed.');

  const open = await db.prepare("SELECT * FROM quiz_attempts WHERE quiz_id=? AND student_id=? AND status='in_progress'").bind(quizId, a.id).first<any>();
  if (open) {
    if (now <= open.deadline + GRACE_MS) return attemptView(open);                       // resume safely after a dropped connection
    await finish(db, open, JSON.parse(open.answers), true, quiz.results_release === 'immediate');   // expired: grade the last saved answers
  }
  const prior = (await db.prepare('SELECT served FROM quiz_attempts WHERE quiz_id=? AND student_id=?').bind(quizId, a.id).all<any>()).results;
  if (prior.length >= quiz.max_attempts) throw new Denied(409, 'You have used all your attempts.');
  const seen = new Set(prior.flatMap(p => (JSON.parse(p.served) as Served[]).map(s => s.qid)));

  const pool = (await db.prepare(`SELECT q.id,q.type,q.marks,q.skill,q.tier,q.body,q.diagram,k.answer FROM quiz_pool p JOIN questions q ON q.id=p.question_id JOIN question_keys k ON k.question_id=q.id
      WHERE p.quiz_id=? AND q.review_status IN ('approved','published') ORDER BY q.id`).bind(quizId).all<any>()).results;
  if (pool.length < quiz.pool_size) throw new Denied(409, 'This quiz is not ready.');
  const attemptId = crypto.randomUUID();
  const fresh = pool.filter(q => !seen.has(q.id)), source = fresh.length >= quiz.pool_size ? fresh : pool;   // retakes prefer unseen questions
  const chosen = seededOrder(source.length, attemptId).slice(0, quiz.pool_size).map(i => source[i]);
  const served: Served[] = chosen.map(q => {
    const body = JSON.parse(q.body), key = JSON.parse(q.answer);
    const n = q.type === 'sequence' ? body.en.items.length : q.type === 'match' ? body.en.pairs.length : body.en.options.length;
    return {qid: q.id, perm: seededOrder(n, attemptId + q.id), q: {type: q.type, marks: q.marks, skill: q.skill, tier: q.tier, en: body.en, ta: body.ta, diagram: q.diagram ? JSON.parse(q.diagram) : null}, key};
  });
  const deadline = Math.min(now + quiz.duration_minutes * 60_000, quiz.closes || Infinity);
  try {
    await db.prepare('INSERT INTO quiz_attempts(id,quiz_id,student_id,attempt_no,started,deadline,served) VALUES(?,?,?,?,?,?,?)').bind(attemptId, quizId, a.id, prior.length + 1, now, deadline, JSON.stringify(served)).run();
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

const releasedNow = (a: any, quiz: any, now = Date.now()) => !!a.released || quiz.results_release === 'immediate' || (quiz.results_release === 'after_close' && quiz.closes > 0 && now >= quiz.closes);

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
    ...base, resultsAvailable: true, score: a.score, maxScore: a.max_score, percent, passed: percent >= quiz.pass_percent,
    questions: served.map((s, i) => ({id: s.qid, skill: s.q.skill, earned: graded[i].earned, max: graded[i].max, correct: graded[i].correct, overridden: !!graded[i].overridden, yourAnswer: graded[i].response,
      explanation: {en: s.q.en.explain, ta: s.q.ta.explain}, correctAnswer: {en: display(s, 'en'), ta: display(s, 'ta')}})),
  };
}

export async function myAttempts(db: Db, actor: Actor | null) {
  const a = await learnerActor(db, actor);
  const rows = (await db.prepare('SELECT t.id,t.quiz_id,q.title,q.results_release,q.closes,t.attempt_no,t.status,t.started,t.submitted_at,t.released,t.score,t.max_score FROM quiz_attempts t JOIN quizzes q ON q.id=t.quiz_id WHERE t.student_id=? ORDER BY t.started DESC').bind(a.id).all<any>()).results;
  return rows.map(r => { const ok = r.status === 'submitted' && releasedNow(r, {results_release: r.results_release, closes: r.closes}); return {id: r.id, quizId: r.quiz_id, title: r.title, attemptNo: r.attempt_no, status: r.status, started: r.started, submittedAt: r.submitted_at, resultsAvailable: ok, score: ok ? r.score : null, maxScore: ok ? r.max_score : null}; });
}

// ---- staff: release, override, analytics -----------------------------------------------------------------------------
export async function releaseResults(db: Db, actor: Actor | null, quizId: string) {
  const quiz = await quizRow(db, quizId);
  await scoped(db, actor, 'quizzes.manage', quiz.course_id);
  const r = await db.prepare("UPDATE quiz_attempts SET released=1 WHERE quiz_id=? AND status='submitted'").bind(quizId).run();
  await audit(db, actor!, 'quiz-release', quizId);
  return {ok: true, released: r.meta.changes};
}

export async function listAttempts(db: Db, actor: Actor | null, quizId: string) {
  const quiz = await quizRow(db, quizId);
  await scoped(db, actor, 'analytics.read', quiz.course_id);
  return (await db.prepare("SELECT t.id,s.name,t.attempt_no,t.status,t.submitted_at,t.late,t.score,t.max_score FROM quiz_attempts t JOIN students s ON s.id=t.student_id WHERE t.quiz_id=? ORDER BY t.started DESC LIMIT 500").bind(quizId).all()).results;
}

/** Trainer/academic override of a single question's marks. A reason is mandatory, the original grade is kept in mark_overrides. */
export async function overrideMarks(db: Db, actor: Actor | null, attemptId: string, questionId: string, marks: unknown, reason: unknown) {
  const a = await db.prepare('SELECT t.*,q.course_id FROM quiz_attempts t JOIN quizzes q ON q.id=t.quiz_id WHERE t.id=?').bind(attemptId).first<any>();
  if (!a) throw new Denied(404, 'Attempt not found.');
  await scoped(db, actor, 'grades.override', a.course_id);
  if (a.status !== 'submitted') throw new Denied(409, 'Only submitted attempts can be adjusted.');
  if (typeof reason !== 'string' || reason.trim().length < 10) throw new Denied(400, 'Give a reason of at least 10 characters.');
  const graded: Graded[] = JSON.parse(a.graded), g = graded.find(x => x.qid === questionId);
  if (!g) throw new Denied(404, 'Question not in this attempt.');
  if (typeof marks !== 'number' || !Number.isInteger(marks) || marks < 0 || marks > g.max) throw new Denied(400, `Marks must be from 0 to ${g.max}.`);
  g.earned = marks; g.overridden = true;
  await db.batch([
    db.prepare('UPDATE quiz_attempts SET graded=?,score=? WHERE id=?').bind(JSON.stringify(graded), sum(graded, x => x.earned), attemptId),
    db.prepare('INSERT INTO mark_overrides(id,attempt_id,question_id,marks,reason,by_user,created) VALUES(?,?,?,?,?,?,?)').bind(crypto.randomUUID(), attemptId, questionId, marks, reason.trim(), actor!.id, Date.now()),
  ]);
  await audit(db, actor!, 'mark-override', `${attemptId}:${questionId}`);
  return {ok: true};
}

/** Question-level analytics: how many got it right, and which wrong answers were most common (by original option index). */
export async function quizAnalytics(db: Db, actor: Actor | null, quizId: string) {
  const quiz = await quizRow(db, quizId);
  await scoped(db, actor, 'analytics.read', quiz.course_id);
  const attempts = (await db.prepare("SELECT served,graded,score,max_score FROM quiz_attempts WHERE quiz_id=? AND status='submitted'").bind(quizId).all<any>()).results;
  const by: Record<string, {skill: string; asked: number; correct: number; wrong: Record<string, number>}> = {};
  for (const t of attempts) {
    const served: Served[] = JSON.parse(t.served), graded: Graded[] = JSON.parse(t.graded);
    served.forEach((s, i) => {
      const e = (by[s.qid] ||= {skill: s.q.skill, asked: 0, correct: 0, wrong: {}});
      e.asked++; if (graded[i].correct) e.correct++;
      else if (s.q.type === 'mcq' && typeof graded[i].response === 'number') { const orig = String(s.perm[graded[i].response as number]); e.wrong[orig] = (e.wrong[orig] || 0) + 1; }
    });
  }
  const scores = attempts.map(t => (t.max_score ? t.score / t.max_score : 0));
  return {attempts: attempts.length, averagePercent: scores.length ? Math.round(100 * scores.reduce((a, b) => a + b, 0) / scores.length) : null,
    questions: Object.entries(by).map(([id, e]) => ({id, skill: e.skill, asked: e.asked, percentCorrect: Math.round(100 * e.correct / e.asked), commonWrongOptions: Object.entries(e.wrong).sort((x, y) => y[1] - x[1]).slice(0, 2).map(([option, count]) => ({option: Number(option), count}))}))};
}

/** Courses a staff member may author assessments for: trainers see their assigned courses; academic and admin roles see all active courses. */
export async function staffCourses(db: Db, actor: Actor | null) {
  if (!actor || !(await can(db, actor, 'questions.write') || await can(db, actor, 'quizzes.manage'))) throw new Denied(403);
  if (actor.role === 'trainer') return (await db.prepare('SELECT c.id,c.title FROM courses c JOIN teaching t ON t.course_id=c.id WHERE t.staff_id=? AND c.active=1 ORDER BY c.title').bind(actor.id).all()).results;
  return (await db.prepare('SELECT id,title FROM courses WHERE active=1 ORDER BY title').all()).results;
}

export async function listQuizzes(db: Db, actor: Actor | null, courseId: string) {
  await scoped(db, actor, 'quizzes.manage', courseId);
  return (await db.prepare('SELECT q.id,q.title,q.kind,q.week,q.tier,q.state,q.pool_size,q.duration_minutes,q.max_attempts,q.results_release,q.opens,q.closes,q.created_by,(SELECT count(*)::int FROM quiz_pool p WHERE p.quiz_id=q.id) AS pool FROM quizzes q WHERE q.course_id=? ORDER BY q.created DESC').bind(courseId).all()).results;
}

export {can};
