import type {Db} from '@tech-adivas-tass/platform-kit/lib/db-types';
import {Denied, type Actor} from '@tech-adivas-tass/platform-kit/lib/rbac';
import {releasedNow} from './quiz';

/**
 * A learner's marks, per enrolled course. A quiz mark appears only once its results are released (immediately, when the quiz closes, or
 * when staff release them); until then the attempt shows as submitted. Assignment marks appear once a trainer has reviewed the work.
 * Nothing here accepts another learner's id: it reads the signed-in learner's own records.
 */
const pct = (score: number, max: number) => (max > 0 ? Math.round((100 * score) / max) : 0);
const avg = (xs: number[]) => (xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : null);

export async function myResults(db: Db, actor: Actor | null, now = Date.now()) {
  if (!actor || actor.role !== 'learner') throw new Denied(403, 'Sign in as a learner to see your results.');
  const courses = (await db.prepare('SELECT e.course_id,c.title FROM enrolments e JOIN courses c ON c.id=e.course_id WHERE e.student_id=? AND e.active=1 AND c.active=1 ORDER BY e.starts DESC').bind(actor.id).all<any>()).results;
  const attempts = (await db.prepare(`SELECT t.id,t.quiz_id,t.attempt_no,t.score,t.max_score,t.released,t.window_closes,t.submitted_at,q.course_id,q.title,q.kind,q.week,q.pass_percent,q.results_release,q.closes
      FROM quiz_attempts t JOIN quizzes q ON q.id=t.quiz_id WHERE t.student_id=? AND t.status='submitted' ORDER BY t.submitted_at`).bind(actor.id).all<any>()).results;
  const subs = (await db.prepare(`SELECT s.assignment_id,s.attempt,s.status,s.score,s.reviewed_at,a.course_id,a.title,a.week
      FROM assignment_submissions s JOIN assignments a ON a.id=s.assignment_id WHERE s.student_id=? ORDER BY s.attempt`).bind(actor.id).all<any>()).results;

  const skills = (await db.prepare('SELECT r.course_id,r.competency,r.verified_at,a.title,u.name AS verifier FROM competency_records r JOIN assignments a ON a.id=r.assignment_id JOIN students u ON u.id=r.verified_by WHERE r.student_id=? ORDER BY r.verified_at DESC').bind(actor.id).all<any>()).results;
  const out = courses.map(c => {
    const byQuiz = new Map<string, any[]>();
    for (const a of attempts.filter(x => x.course_id === c.course_id)) byQuiz.set(a.quiz_id, [...(byQuiz.get(a.quiz_id) || []), a]);
    const quizzes = [...byQuiz.values()].map(list => {
      const q = list[0], shown = list.filter(a => releasedNow(a, q, now)).map(a => ({attemptNo: Number(a.attempt_no), score: Number(a.score), maxScore: Number(a.max_score), percent: pct(Number(a.score), Number(a.max_score)), at: Number(a.submitted_at)}));
      const best = shown.reduce<any>((b, a) => (!b || a.percent > b.percent ? a : b), null);
      return {quizId: q.quiz_id, title: q.title, kind: q.kind, week: Number(q.week), attempts: list.length, passPercent: Number(q.pass_percent), resultsPending: list.length > shown.length,
        best: best && {...best, passed: best.maxScore > 0 && 100 * best.score >= Number(q.pass_percent) * best.maxScore}, latest: shown[shown.length - 1] || null};
    }).sort((a, b) => (b.latest?.at ?? 0) - (a.latest?.at ?? 0));
    const latestSub = new Map<string, any>();
    for (const s of subs.filter(x => x.course_id === c.course_id)) latestSub.set(s.assignment_id, s);        // ascending attempts: the last one wins
    const assignments = [...latestSub.values()].map(s => ({assignmentId: s.assignment_id, title: s.title, week: Number(s.week), attempt: Number(s.attempt), status: s.status as string, score: s.score === null || s.status === 'submitted' ? null : Number(s.score)}))
      .sort((a, b) => a.week - b.week);
    const graded = assignments.filter(a => a.score !== null && a.status === 'accepted').map(a => a.score as number), quizBest = quizzes.filter(q => q.best).map(q => q.best.percent);
    const competencies = skills.filter(x => x.course_id === c.course_id).map(x => ({competency: x.competency, lab: x.title, verifiedBy: x.verifier, verifiedAt: Number(x.verified_at)}));
    return {courseId: c.course_id, title: c.title, quizzes, assignments, competencies,
      summary: {quizzesTaken: quizzes.length, quizzesPassed: quizzes.filter(q => q.best?.passed).length, quizAverage: avg(quizBest), assignmentsAccepted: graded.length, assignmentAverage: avg(graded)}};
  });
  const all = out.flatMap(c => c.quizzes.filter(q => q.best).map(q => q.best.percent)), marks = out.flatMap(c => c.assignments.filter(a => a.score !== null && a.status === 'accepted').map(a => a.score as number));
  return {courses: out, overall: {quizAverage: avg(all), assignmentAverage: avg(marks), quizzesTaken: out.reduce((n, c) => n + c.summary.quizzesTaken, 0), quizzesPassed: out.reduce((n, c) => n + c.summary.quizzesPassed, 0)}};
}
