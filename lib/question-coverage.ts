import type {Db} from './db-types';
import {requirePermission, type Actor} from './rbac';
import {courses} from './taxonomy';
import {loadCourseContent} from './course-content-server';
import {isQuarantined} from './quarantine';

/**
 * Question coverage for the academic head: per course, which learning outcomes have questions, how many practice questions each level has,
 * which outcome tags were set automatically and still need confirming, how many approved graded questions each week has, and any quiz
 * that still contains public practice items. Counts only; no answers.
 */
export async function questionCoverage(db: Db, actor: Actor | null) {
  await requirePermission(db, actor, 'content.approve');
  const bank = (await db.prepare(`SELECT course_id, week, count(*) FILTER (WHERE review_status='approved' AND source<>'public_practice')::int AS approved,
      count(*) FILTER (WHERE source<>'public_practice' AND coalesce(outcome,'')='')::int AS no_outcome, count(*) FILTER (WHERE source='public_practice')::int AS practice
    FROM questions GROUP BY course_id, week`).all<any>()).results;
  const leaks = (await db.prepare(`SELECT z.id, z.title, z.course_id, z.state, count(*)::int AS n FROM quiz_pool p JOIN quizzes z ON z.id=p.quiz_id JOIN questions q ON q.id=p.question_id
    WHERE (q.created_by='content-import' OR q.source='public_practice') GROUP BY z.id, z.title, z.course_id, z.state ORDER BY z.state DESC`).all<any>()).results;
  const rows = courses.map(c => {
    const ct = loadCourseContent(c.id); if (!ct) return null;
    const tiers = ct.audiences.map(a => a.tier);
    const practice = ct.questions.filter(q => tiers.includes(q.tier) && !isQuarantined(c.id, q.id));
    const byTier = Object.fromEntries(tiers.map(t => [t, practice.filter(q => q.tier === t).length]));
    const covered = new Set(practice.map(q => q.outcome).filter(Boolean));
    const missing = ct.outcomes.filter(o => !covered.has(o.id)).map(o => ({id: o.id, text: o.text}));
    const b = bank.filter(r => r.course_id === c.id), weeks = ct.weeks.map(w => ({week: w.n, approved: Number(b.find(r => Number(r.week) === w.n)?.approved ?? 0)}));
    return {id: c.id, title: c.title, status: ct.status, tiers, byTier, outcomes: ct.outcomes.length, outcomesCovered: ct.outcomes.length - missing.length, missing,
      autoTagged: practice.filter(q => q.outcomeAuto).length, bankApproved: weeks.reduce((a, w) => a + w.approved, 0), thinWeeks: weeks.filter(w => w.approved < 3).map(w => w.week),
      bankNoOutcome: b.reduce((a, r) => a + Number(r.no_outcome), 0), bankPractice: b.reduce((a, r) => a + Number(r.practice), 0)};
  }).filter(Boolean) as any[];
  return {rows, leaks: leaks.map(l => ({...l, n: Number(l.n)})), totals: {courses: rows.length, outcomesUncovered: rows.reduce((a, r) => a + r.missing.length, 0), autoTagged: rows.reduce((a, r) => a + r.autoTagged, 0), quizzesWithPractice: leaks.length}};
}
