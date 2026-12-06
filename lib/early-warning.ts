import type {Db} from '@tech-adivas-tass/platform-kit/lib/db-types';
import {notify, recipientsWith} from './notifications';
import {courseProgress} from './learning';
import {log} from './log';

/**
 * Early warnings, raised by the hourly notification job. Like the attendance alert they announce a change, not a state, and carry a dedupe key so nobody is told twice.
 *   - A learner who is two or more weeks behind the course schedule (again only if they fall further behind).
 *   - Work that is more than a day past its due date with nothing handed in (looked at for a week after the due date, so a first run does not dig up old history).
 *   - Submitted work that has waited three days or more for a mark: the staff who review that course are told.
 * Recipients: the learner, their linked parent or guardian, and the trainers of their batches. E-mail carries only the generic title; names and figures stay in-app.
 */
const DAY = 86400_000;
export const BEHIND_WEEKS = 2;
export const REVIEW_WAIT_DAYS = 3;
export const OVERDUE_LOOKBACK_DAYS = 7;

async function circle(db: Db, studentId: string, courseId: string) {
  const guardians = (await db.prepare('SELECT guardian_id AS id FROM guardianships WHERE student_id=? AND revoked_at IS NULL AND verified_at IS NOT NULL').bind(studentId).all<{id: string}>()).results.map(r => r.id);
  const trainers = (await db.prepare("SELECT DISTINCT b.trainer_id AS id FROM batch_members m JOIN batches b ON b.id=m.batch_id WHERE m.student_id=? AND m.status='active' AND b.course_id=? AND b.trainer_id IS NOT NULL").bind(studentId, courseId).all<{id: string}>()).results.map(r => r.id);
  return {guardians, trainers};
}

export async function sendEarlyWarnings(db: Db, now = Date.now()) {
  const out = {behind: 0, overdue: 0, reviewWaiting: 0};
  try {
    const enrolled = (await db.prepare("SELECT e.student_id,e.course_id,u.name,c.title FROM enrolments e JOIN students u ON u.id=e.student_id JOIN courses c ON c.id=e.course_id WHERE e.active=1 AND u.active=1 AND u.role='learner'").all<any>()).results;
    for (const e of enrolled) {
      const p = await courseProgress(db, e.student_id, e.course_id, now);
      if (!p || p.behind < BEHIND_WEEKS) continue;
      const {guardians, trainers} = await circle(db, e.student_id, e.course_id), key = `behind:${e.student_id}:${e.course_id}:${p.behind}`;
      const detail = `${p.behind} weeks behind the schedule (week ${p.currentWeek} is open, ${p.weeksDone} of ${p.weeks} completed).`;
      out.behind += await notify(db, [e.student_id], {kind: 'progress.behind', title: 'You are falling behind in your course', body: `${e.title}: ${detail}`, link: '/learn/home', dedupeKey: key + ':learner'}, now);
      if (guardians.length) out.behind += await notify(db, guardians, {kind: 'progress.behind', title: "Your child is falling behind in their course", body: `${e.name}, ${e.title}: ${detail}`, link: '/parent', dedupeKey: key + ':guardian'}, now);
      if (trainers.length) out.behind += await notify(db, trainers, {kind: 'progress.behind', title: "A learner is falling behind in their course", body: `${e.name}, ${e.title}: ${detail}`, link: `/trainer/learner/${e.student_id}`, dedupeKey: key + ':trainer'}, now);
    }

    const late = (await db.prepare("SELECT i.id,i.title,i.due,i.course_id,i.batch_id FROM work_items i WHERE i.status='open' AND i.due<? AND i.due>=?").bind(now - DAY, now - OVERDUE_LOOKBACK_DAYS * DAY).all<any>()).results;
    for (const w of late) {
      const pool = w.batch_id
        ? (await db.prepare("SELECT m.student_id AS id,u.name FROM batch_members m JOIN students u ON u.id=m.student_id WHERE m.batch_id=? AND m.status='active' AND u.active=1").bind(w.batch_id).all<any>()).results
        : (await db.prepare('SELECT e.student_id AS id,u.name FROM enrolments e JOIN students u ON u.id=e.student_id WHERE e.course_id=? AND e.active=1 AND u.active=1').bind(w.course_id).all<any>()).results;
      const done = new Set((await db.prepare("SELECT DISTINCT student_id AS id FROM work_submissions WHERE item_id=? AND status IN ('submitted','reviewed')").bind(w.id).all<{id: string}>()).results.map(r => r.id));
      for (const l of pool.filter((x: any) => !done.has(x.id))) {
        const {guardians, trainers} = await circle(db, l.id, w.course_id), key = `overdue:${w.id}:${l.id}`;
        out.overdue += await notify(db, [l.id], {kind: 'work.overdue', title: 'Work is past its due date', body: `"${w.title}" was due and nothing has been handed in yet. You can still submit it; it will be marked late.`, link: '/learn/work?id=' + w.id, dedupeKey: key + ':learner'}, now);
        if (guardians.length) out.overdue += await notify(db, guardians, {kind: 'work.overdue', title: "Your child's work is past its due date", body: `${l.name}: "${w.title}" has not been handed in.`, link: '/parent', dedupeKey: key + ':guardian'}, now);
        if (trainers.length) out.overdue += await notify(db, trainers, {kind: 'work.overdue', title: 'A learner has work past its due date', body: `${l.name}: "${w.title}" has not been handed in.`, link: '/trainer/work?id=' + w.id, dedupeKey: key + ':trainer'}, now);
      }
    }

    const waiting = (await db.prepare("SELECT s.id,s.created,i.title,i.course_id FROM work_submissions s JOIN work_items i ON i.id=s.item_id WHERE s.status='submitted' AND s.created<=?").bind(now - REVIEW_WAIT_DAYS * DAY).all<any>()).results;
    for (const s of waiting) {
      const staff = await recipientsWith(db, 'assignments.review', {courseId: s.course_id});
      out.reviewWaiting += await notify(db, staff, {kind: 'work.review_waiting', title: `Work has been waiting ${REVIEW_WAIT_DAYS} days or more for a mark`, body: `"${s.title}" was handed in ${Math.floor((now - Number(s.created)) / DAY)} days ago.`, link: '/trainer/work', dedupeKey: `review-wait:${s.id}`}, now);
    }
  } catch (e) { log('ERROR', 'early-warnings-failed', {error: e instanceof Error ? e.message : 'unknown'}); }
  return out;
}
