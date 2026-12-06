import type {Db} from '@tech-adivas-tass/platform-kit/lib/db-types';
import {Denied, requirePermission, type Actor} from '@tech-adivas-tass/platform-kit/lib/rbac';
import {reachedWeek} from './learning';

/**
 * Interactive units: animated walkthroughs, practice with instant feedback, sorting and short checks inside a course week.
 * - The unit file (content/interactive/<course>/<unit>.json) holds the answers. The learner's browser never receives them: a unit is sent through `publicUnit`,
 *   and every answer is graded here, on the server, from a single choice.
 * - A wrong answer gets a nudge, never the reason or the answer; the reason appears only once the item is answered correctly.
 * - Progress is kept per learner and item: attempts, whether the first try was right, and whether it is now right (once right, it stays right).
 * - A unit is complete when every block is complete: walkthrough steps all seen, practice and sorting all correct, and every check question answered correctly
 *   (the check is scored on first tries, so retrying never inflates the score).
 */
export type Walkthrough = {id: string; kind: 'walkthrough'; title: string; columns: {title: string; rows: string[]}[]; balance?: {left: number[]; right: number[]}; steps: {say: string; values: Record<string, number>; hit?: string[]}[]};
export type TAccounts = {id: string; kind: 'taccounts'; title: string; rules?: string[]; items: {id: string; say: string; amount: number; accounts: {id: string; name: string; type: string; side: 'Debit' | 'Credit'; why: string}[]}[]};
export type Sort = {id: string; kind: 'sort'; title: string; choices: string[]; items: {id: string; name: string; answer: number; why: string}[]};
export type Check = {id: string; kind: 'quiz'; title: string; items: {id: string; q: string; options: string[]; answer: number; why: string}[]};
export type Block = Walkthrough | TAccounts | Sort | Check;
export type Unit = {id: string; courseId: string; week: number; title: string; minutes: number; intro: string; passPercent: number; blocks: Block[]};

const isStr = (x: unknown, min = 1, max = 2000): x is string => typeof x === 'string' && x.trim().length >= min && x.length <= max;
const ID = /^[a-z0-9][a-z0-9-]{0,40}$/;

/** The quality gate for a unit file. Returns a list of problems; empty means valid. */
export function validateUnit(u: any, expect?: {courseId?: string}): string[] {
  const e: string[] = [];
  if (!u || typeof u !== 'object') return ['The unit is not valid.'];
  if (!ID.test(String(u.id))) e.push('id must be lower-case letters, digits and hyphens');
  if (!isStr(u.courseId) || (expect?.courseId && u.courseId !== expect.courseId)) e.push('courseId is missing or does not match');
  if (!Number.isInteger(u.week) || u.week < 1 || u.week > 60) e.push('week must be a whole number from 1 to 60');
  if (!isStr(u.title, 5, 150) || !isStr(u.intro, 20, 800)) e.push('title (5-150) and intro (20-800 characters) are required');
  if (!Number.isInteger(u.minutes) || u.minutes < 5 || u.minutes > 120) e.push('minutes must be 5 to 120');
  if (!Number.isInteger(u.passPercent) || u.passPercent < 1 || u.passPercent > 100) e.push('passPercent must be 1 to 100');
  const blocks: any[] = Array.isArray(u.blocks) ? u.blocks : [];
  if (!blocks.length || blocks.length > 12) e.push('1 to 12 blocks are required');
  const bids = new Set<string>();
  for (const b of blocks) {
    const w = 'block ' + b?.id;
    if (!ID.test(String(b?.id)) || bids.has(b.id)) { e.push(w + ': id must be unique lower-case letters, digits and hyphens'); continue; }
    bids.add(b.id);
    if (!isStr(b.title, 3, 150)) e.push(w + ': title required');
    const itemIds = new Set<string>();
    const uniq = (id: unknown, where: string) => { if (!ID.test(String(id)) || itemIds.has(String(id))) e.push(where + ': id must be unique'); else itemIds.add(String(id)); };
    if (b.kind === 'walkthrough') {
      const cols: any[] = Array.isArray(b.columns) ? b.columns : [];
      const rows = cols.flatMap(c => c?.rows || []);
      if (cols.length < 2 || cols.length > 4 || !cols.every(c => isStr(c?.title, 3, 80) && Array.isArray(c.rows) && c.rows.length >= 1 && c.rows.length <= 6 && c.rows.every((r: unknown) => isStr(r, 1, 60)))) e.push(w + ': 2-4 columns, each with a title and 1-6 rows');
      if (new Set(rows).size !== rows.length) e.push(w + ': row names must be unique');
      if (b.balance !== undefined && !(Array.isArray(b.balance.left) && Array.isArray(b.balance.right) && [...b.balance.left, ...b.balance.right].every((n: unknown) => Number.isInteger(n) && (n as number) >= 0 && (n as number) < cols.length))) e.push(w + ': balance refers to a column that does not exist');
      const steps: any[] = Array.isArray(b.steps) ? b.steps : [];
      if (steps.length < 2 || steps.length > 12) e.push(w + ': 2 to 12 steps required');
      steps.forEach((s, i) => {
        if (!isStr(s?.say, 20, 700)) e.push(`${w} step ${i + 1}: caption of 20 to 700 characters required`);
        const v = s?.values;
        if (!v || typeof v !== 'object' || rows.some(r => typeof v[r] !== 'number' || !Number.isFinite(v[r]) || v[r] < 0 || v[r] > 1e9)) e.push(`${w} step ${i + 1}: a number from 0 to 1,000,000,000 is needed for every row`);
        if (s?.hit !== undefined && (!Array.isArray(s.hit) || s.hit.some((h: unknown) => !rows.includes(h as string)))) e.push(`${w} step ${i + 1}: hit names a row that does not exist`);
        if (b.balance && v && typeof v === 'object') { const sum = (ix: number[]) => ix.reduce((n, c) => n + (cols[c]?.rows || []).reduce((m: number, r: string) => m + (v[r] || 0), 0), 0); if (sum(b.balance.left) !== sum(b.balance.right)) e.push(`${w} step ${i + 1}: the two sides do not balance`); }
      });
    } else if (b.kind === 'taccounts') {
      const items: any[] = Array.isArray(b.items) ? b.items : [];
      if (!items.length || items.length > 10) e.push(w + ': 1 to 10 transactions required');
      items.forEach((it, i) => { uniq(it?.id, `${w} transaction ${i + 1}`);
        if (!isStr(it?.say, 10, 400) || !Number.isInteger(it?.amount) || it.amount < 1) e.push(`${w} transaction ${i + 1}: description and a whole-rupee amount required`);
        const ids = new Set<string>(); const ac: any[] = Array.isArray(it?.accounts) ? it.accounts : [];
        if (ac.length < 2 || ac.length > 4 || !ac.every(a => ID.test(String(a?.id)) && !ids.has(a.id) && ids.add(a.id) && isStr(a?.name, 2, 80) && isStr(a?.type, 2, 20) && (a?.side === 'Debit' || a?.side === 'Credit') && isStr(a?.why, 10, 300))) e.push(`${w} transaction ${i + 1}: 2-4 accounts with id, name, type, side and a reason`);
        else if (!ac.some(a => a.side === 'Debit') || !ac.some(a => a.side === 'Credit')) e.push(`${w} transaction ${i + 1}: needs at least one debit and one credit`); });
    } else if (b.kind === 'sort') {
      if (!Array.isArray(b.choices) || b.choices.length < 2 || b.choices.length > 5 || !b.choices.every((c: unknown) => isStr(c, 2, 40))) e.push(w + ': 2-5 choices required');
      const items: any[] = Array.isArray(b.items) ? b.items : [];
      if (items.length < 3 || items.length > 20) e.push(w + ': 3 to 20 items required');
      items.forEach((it, i) => { uniq(it?.id, `${w} item ${i + 1}`); if (!isStr(it?.name, 2, 100) || !Number.isInteger(it?.answer) || it.answer < 0 || it.answer >= (b.choices?.length || 0) || !isStr(it?.why, 10, 300)) e.push(`${w} item ${i + 1}: name, a valid answer and a reason required`); });
    } else if (b.kind === 'quiz') {
      const items: any[] = Array.isArray(b.items) ? b.items : [];
      if (!items.length || items.length > 20) e.push(w + ': 1 to 20 questions required');
      items.forEach((it, i) => { uniq(it?.id, `${w} question ${i + 1}`);
        if (!isStr(it?.q, 10, 400) || !Array.isArray(it.options) || it.options.length < 3 || it.options.length > 5 || !it.options.every((o: unknown) => isStr(o, 1, 200)) || new Set(it.options).size !== it.options.length || !Number.isInteger(it.answer) || it.answer < 0 || it.answer >= it.options.length || !isStr(it.why, 10, 400)) e.push(`${w} question ${i + 1}: question, 3-5 different options, a valid answer and a reason required`); });
    } else e.push(w + ': unknown kind');
  }
  return e;
}

/** What the learner's browser may receive: everything except the answers and the reasons. */
export function publicUnit(u: Unit) {
  const blocks = u.blocks.map(b => {
    switch (b.kind) {
      case 'walkthrough': return b;
      case 'taccounts': return {...b, items: b.items.map(i => ({id: i.id, say: i.say, amount: i.amount, accounts: i.accounts.map(a => ({id: a.id, name: a.name, type: a.type}))}))};
      case 'sort': return {...b, items: b.items.map(i => ({id: i.id, name: i.name}))};
      case 'quiz': return {...b, items: b.items.map(i => ({id: i.id, q: i.q, options: i.options}))};
    }
  });
  return {id: u.id, courseId: u.courseId, week: u.week, title: u.title, minutes: u.minutes, intro: u.intro, passPercent: u.passPercent, blocks};
}

const keyOf = (b: Block, itemId: string) => {
  switch (b.kind) {
    case 'taccounts': for (const t of b.items) for (const a of t.accounts) if (`${t.id}.${a.id}` === itemId) return {answer: a.side, why: a.why, choices: ['Debit', 'Credit']};
      return null;
    case 'sort': { const i = b.items.find(x => x.id === itemId); return i ? {answer: String(i.answer), why: i.why, choices: b.choices.map((_, k) => String(k))} : null; }
    case 'quiz': { const i = b.items.find(x => x.id === itemId); return i ? {answer: String(i.answer), why: i.why, choices: i.options.map((_, k) => String(k))} : null; }
    default: return null;
  }
};
const itemIdsOf = (b: Block): string[] => b.kind === 'walkthrough' ? b.steps.map((_, i) => 's' + i) : b.kind === 'taccounts' ? b.items.flatMap(t => t.accounts.map(a => `${t.id}.${a.id}`)) : b.items.map(i => i.id);

export type UnitLoader = (courseId: string, unitId: string) => Promise<Unit | null>;

async function context(db: Db, actor: Actor | null, courseId: string, unitId: string, load: UnitLoader, now: number) {
  if (!actor) throw new Denied(403, 'Sign in to continue.');
  if (actor.role !== 'learner') throw new Denied(403, 'This is a learner view.');
  const en = await db.prepare('SELECT e.starts,c.weeks FROM enrolments e JOIN courses c ON c.id=e.course_id WHERE e.student_id=? AND e.course_id=? AND e.active=1 AND c.active=1').bind(actor.id, courseId).first<{starts: number; weeks: number}>();
  const unit = en ? await load(courseId, unitId) : null;
  if (!en || !unit) throw new Denied(404, 'Unit not found.');
  if (unit.week > reachedWeek(en.starts, en.weeks, now)) throw new Denied(404, 'Unit not found.');
  return unit;
}

type Row = {block_id: string; item_id: string; choice: string; correct: number; first_try: number; attempts: number};
const rowsOf = async (db: Db, studentId: string, courseId: string, unitId: string) => (await db.prepare('SELECT block_id,item_id,choice,correct,first_try,attempts FROM interactive_results WHERE student_id=? AND course_id=? AND unit_id=?').bind(studentId, courseId, unitId).all<Row>()).results;

/** Per block and for the whole unit: how much is done, the first-try score of the check, and whether the unit is complete and passed. */
export function summarise(u: Unit, rows: Row[]) {
  const by = new Map(rows.map(r => [r.block_id + '/' + r.item_id, r]));
  const blocks = u.blocks.map(b => {
    const ids = itemIdsOf(b), done = ids.filter(i => by.get(b.id + '/' + i)?.correct).length, first = ids.filter(i => by.get(b.id + '/' + i)?.first_try).length;
    return {id: b.id, kind: b.kind, total: ids.length, done, complete: done === ids.length, ...(b.kind === 'quiz' ? {firstTryPercent: Math.round(100 * first / ids.length)} : {})};
  });
  const check = blocks.find(b => b.kind === 'quiz') as {firstTryPercent?: number} | undefined;
  const complete = blocks.every(b => b.complete);
  return {blocks, complete, passed: complete && (check?.firstTryPercent === undefined || check.firstTryPercent >= u.passPercent), done: blocks.reduce((n, b) => n + b.done, 0), total: blocks.reduce((n, b) => n + b.total, 0)};
}

/** The learner's saved state for a unit: per item attempts and correctness, with the reason shown only for items already answered correctly. */
function stateOf(u: Unit, rows: Row[]) {
  const items: Record<string, {correct: boolean; attempts: number; firstTry: boolean; choice: string; why?: string}> = {};
  for (const r of rows) {
    const b = u.blocks.find(x => x.id === r.block_id); if (!b) continue;
    const k = b.kind === 'walkthrough' ? null : keyOf(b, r.item_id);
    items[r.block_id + '/' + r.item_id] = {correct: !!r.correct, attempts: r.attempts, firstTry: !!r.first_try, choice: r.choice, ...(r.correct && k ? {why: k.why} : {})};
  }
  return items;
}

export async function openUnit(db: Db, actor: Actor | null, courseId: string, unitId: string, load: UnitLoader, now = Date.now()) {
  const unit = await context(db, actor, courseId, unitId, load, now), rows = await rowsOf(db, actor!.id, courseId, unitId);
  return {unit: publicUnit(unit), state: stateOf(unit, rows), summary: summarise(unit, rows)};
}

const upsert = (db: Db, id: string, courseId: string, unitId: string, blockId: string, itemId: string, choice: string, correct: boolean, now: number) =>
  db.prepare(`INSERT INTO interactive_results(student_id,course_id,unit_id,block_id,item_id,choice,correct,first_try,attempts,created,updated) VALUES(?,?,?,?,?,?,?,?,1,?,?)
    ON CONFLICT(student_id,course_id,unit_id,block_id,item_id) DO UPDATE SET choice=EXCLUDED.choice,attempts=interactive_results.attempts+1,correct=GREATEST(interactive_results.correct,EXCLUDED.correct),updated=EXCLUDED.updated
    WHERE interactive_results.correct=0`).bind(id, courseId, unitId, blockId, itemId, choice, correct ? 1 : 0, correct ? 1 : 0, now, now).run();

/** Grades one answer. A wrong answer returns a nudge only. Re-answering an item that is already correct changes nothing. */
export async function answerItem(db: Db, actor: Actor | null, courseId: string, unitId: string, blockId: unknown, itemId: unknown, choice: unknown, load: UnitLoader, now = Date.now()) {
  const unit = await context(db, actor, courseId, unitId, load, now);
  const b = unit.blocks.find(x => x.id === blockId);
  if (!b || b.kind === 'walkthrough' || typeof itemId !== 'string' || typeof choice !== 'string') throw new Denied(400, 'That answer could not be read.');
  const k = keyOf(b, itemId);
  if (!k) throw new Denied(400, 'That answer could not be read.');
  if (!k.choices.includes(choice)) throw new Denied(400, 'Choose one of the options shown.');
  const prev = await db.prepare('SELECT correct,attempts FROM interactive_results WHERE student_id=? AND course_id=? AND unit_id=? AND block_id=? AND item_id=?').bind(actor!.id, courseId, unitId, b.id, itemId).first<{correct: number; attempts: number}>();
  if (prev?.correct) return {correct: true, already: true, why: k.why, ...(await progress(db, actor!.id, unit))};
  if ((prev?.attempts ?? 0) >= 50) throw new Denied(429, 'Too many tries on this item. Ask your trainer for help.');
  const ok = choice === k.answer;
  await upsert(db, actor!.id, courseId, unitId, b.id, itemId, choice, ok, now);
  const nudge = b.kind === 'taccounts' ? 'Not quite. Check the account type, then ask which way the value moves.' : b.kind === 'sort' ? 'Not quite. Ask: is it something owned, a person or firm, or an expense or income?' : 'Not quite. Read the question again and try another option.';
  return {correct: ok, attempts: (prev?.attempts ?? 0) + 1, ...(ok ? {why: k.why} : {nudge}), ...(await progress(db, actor!.id, unit))};
}

/** Records that a walkthrough step was seen. */
export async function viewStep(db: Db, actor: Actor | null, courseId: string, unitId: string, blockId: unknown, step: unknown, load: UnitLoader, now = Date.now()) {
  const unit = await context(db, actor, courseId, unitId, load, now);
  const b = unit.blocks.find(x => x.id === blockId);
  if (!b || b.kind !== 'walkthrough' || !Number.isInteger(step) || (step as number) < 0 || (step as number) >= b.steps.length) throw new Denied(400, 'That step could not be read.');
  await db.prepare(`INSERT INTO interactive_results(student_id,course_id,unit_id,block_id,item_id,choice,correct,first_try,attempts,created,updated) VALUES(?,?,?,?,?,'seen',1,1,1,?,?) ON CONFLICT DO NOTHING`).bind(actor!.id, courseId, unitId, b.id, 's' + step, now, now).run();
  return progress(db, actor!.id, unit);
}
async function progress(db: Db, studentId: string, unit: Unit) { return {summary: summarise(unit, await rowsOf(db, studentId, unit.courseId, unit.id))}; }

/** For trainers and academic staff: who has finished a unit, and which items learners miss on the first try. */
export async function unitStats(db: Db, actor: Actor | null, courseId: string, unitId: string, load: UnitLoader) {
  const a = await requirePermission(db, actor, 'content.edit');   // academic staff, and trainers for their own courses
  if (a.role === 'trainer' && !await db.prepare('SELECT 1 AS ok FROM teaching WHERE staff_id=? AND course_id=?').bind(a.id, courseId).first()) throw new Denied(403, 'This course is outside your assignment.');
  const unit = await load(courseId, unitId); if (!unit) throw new Denied(404, 'Unit not found.');
  const all = (await db.prepare('SELECT student_id,block_id,item_id,correct,first_try,attempts,choice FROM interactive_results WHERE course_id=? AND unit_id=?').bind(courseId, unitId).all<Row & {student_id: string}>()).results;
  const learners = [...new Set(all.map(r => r.student_id))];
  const complete = learners.filter(id => summarise(unit, all.filter(r => r.student_id === id)).complete).length;
  const missed = unit.blocks.flatMap(b => itemIdsOf(b).filter(() => b.kind !== 'walkthrough').map(i => {
    const rs = all.filter(r => r.block_id === b.id && r.item_id === i), tried = rs.length;
    return {block: b.id, item: i, learners: tried, firstTryPercent: tried ? Math.round(100 * rs.filter(r => r.first_try).length / tried) : null, averageAttempts: tried ? Math.round(10 * rs.reduce((n, r) => n + r.attempts, 0) / tried) / 10 : null};
  })).filter(x => x.learners).sort((x, y) => (x.firstTryPercent ?? 100) - (y.firstTryPercent ?? 100));
  return {unit: {id: unit.id, title: unit.title}, started: learners.length, complete, hardest: missed.slice(0, 5)};
}
