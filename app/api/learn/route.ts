import {joinSession} from '@/lib/online';
import {database, sessionActor} from '@tech-adivas-tass/platform-kit/lib/security';
import {myResults} from '@/lib/results';
import {myCertificateOutlook, dashboard, buildWeeks, availableAssignments, submitWork, markWeekComplete, markLessonComplete, submitSelfCheck, mySelfCheck, lessonsDone, courseProgress, certificateEligibility, studentFeedback, myCertificates} from '@/lib/learning';
import {studentSchedule, myAttendanceDetail} from '@/lib/ops';
import {myGuardiansView, withdrawGuardianConsent} from '@/lib/guardians';
import {getContent, baselineContent, liveOverlay} from '@/lib/content-store';
import {myRecommendations, setInterests} from '@/lib/recommend';
import {videoSummary} from '@/lib/video';
import {moduleVideosEnabled} from '@/lib/features';
import {openUnit, answerItem, viewStep, unitStats} from '@/lib/interactive';
import {loadUnit, listUnits} from '@/lib/interactive-files';
import {Denied} from '@tech-adivas-tass/platform-kit/lib/rbac';
import {requestLeave, withdrawLeave, listLeave, checkIn} from '@/lib/attendance-extras';
import {fail, json, readJson} from '../_http';
export const dynamic = 'force-dynamic';

const s = (v: unknown, n = 100) => (typeof v === 'string' ? v.trim().slice(0, n) : '');

// Learner-facing data. Every function checks the signed-in learner's own enrolment; nothing here accepts another learner's id.
export async function GET(request: Request) {
  try {
    if (process.env.APP_SURFACE === 'engineering') return json({error: 'Not found.'}, 404);
    const p = new URL(request.url).searchParams, op = p.get('op'), db = database(), actor = await sessionActor();
    switch (op) {
      case 'dashboard': {
        const d = await dashboard(db, actor);
        // The curriculum of each course: every week's title and status, with the topics once a week is open.
        const courses = await Promise.all(d.courses.map(async c => ({...c, videos: moduleVideosEnabled() ? await videoSummary(db, actor!.id, c.courseId) : {total: 0, done: 0, percent: 0}, curriculum: buildWeeks(c, await getContent(c.courseId)).map(w => ({n: w.n, title: w.title, status: w.status, topics: 'theory' in w ? w.theory : []}))})));
        return json({...d, courses});
      }
      case 'results': { const d=await myResults(db,actor);return json({courses:d.courses.map(c=>({courseId:c.courseId,title:c.title,quizzes:c.quizzes,summary:{quizzesTaken:c.summary.quizzesTaken,quizzesPassed:c.summary.quizzesPassed,quizAverage:c.summary.quizAverage}})),overall:{quizAverage:d.overall.quizAverage,quizzesTaken:d.overall.quizzesTaken,quizzesPassed:d.overall.quizzesPassed}}); }
      case 'assignments': throw new Denied(404, 'Written assignments have been retired. Use quiz assessments.');
      case 'feedback': throw new Denied(404, 'Written-assignment feedback is archived.');
      case 'schedule': return json(await studentSchedule(db, actor));
      case 'attendance': return json(await myAttendanceDetail(db, actor));
      case 'certificates': return json({certificates: await myCertificates(db, actor)});
      case 'my-leave': return json(await listLeave(db, actor));
      case 'certificate-outlook': return json({outlook: await myCertificateOutlook(db, actor, Date.now(), async id => (await getContent(id))?.certification ?? null)});
      case 'recommendations': { const live = await liveOverlay(db); return json(await myRecommendations(db, actor, id => live.has(id) || !!baselineContent(id))); }
      case 'guardians': return json(await myGuardiansView(db, actor));
      case 'course': {
        if (!actor) throw new Denied(403, 'Sign in to continue.');
        const id = s(p.get('id')), prog = await courseProgress(db, actor.id, id);
        if (!prog || actor.role !== 'learner') throw new Denied(404, 'Course not found.');
        const c = await getContent(id);
        const weeks = buildWeeks(prog, c);
        const all = c?.lessons || [], full = all.some(l => l.id), lessons = full ? [] : all.filter(l => l.week <= prog.currentWeek);   // full lessons are fetched one at a time (op=lesson)
        // Courses with full lessons also get: the outline of every lesson (so the structure is visible), what is done, the labs that have opened (never the trainer's notes),
        // the learner's own work on each lab, the grading framework and where the learner stands against the certificate requirements.
        const extra: Record<string, unknown> = {};
        if (full) {
          const opens = (l: {week: number; lessons: string[]}) => Math.min(l.week, ...l.lessons.map(x => all.find(y => y.id === x)?.week ?? l.week));
          const labs = (c?.labs || []).filter(l => opens(l) <= prog.currentWeek).map(({trainerNote, submission, ...l}) => ({...l, work:null}));
          const policy = c?.certification ?? null;
          Object.assign(extra, {
            outline: all.filter(l => l.id).map(l => ({id: l.id, title: l.title, week: l.week, module: l.module, kind: l.kind, minutes: l.minutes, lab: l.lab})),
            lessonsDone: await lessonsDone(db, actor.id, id), labs, meta: c?.meta ?? null, modules: c?.modules ?? [], datasets: c?.datasets ?? [], project: c?.projects?.[0] ?? null,
            certification: {mode:'quiz', note:'Complete your course weeks, meet attendance requirements and pass the published graded quizzes. Quiz results must be released before certification.', eligibility: await certificateEligibility(db, actor.id, id, Date.now(), policy)},
          });
        }
        return json({progress: prog, weeks, lessons, outcomes: c?.outcomes || [], hasContent: !!c, moduleVideos: moduleVideosEnabled(), ...extra});
      }
      case 'lesson': {                                    // one full lesson, only once its week has opened for this learner
        if (!actor) throw new Denied(403, 'Sign in to continue.');
        const id = s(p.get('id')), prog = await courseProgress(db, actor.id, id);
        if (!prog || actor.role !== 'learner') throw new Denied(404, 'Course not found.');
        const l = ((await getContent(id))?.lessons || []).find(x => x.id === s(p.get('lesson')));
        if (!l || l.week > prog.currentWeek) throw new Denied(404, 'Lesson not found.');
        return json({lesson: l, selfCheckAnswers: l.selfCheck?.length ? await mySelfCheck(db, actor.id, id, l.id!) : null});
      }
      case 'unit': return json(await openUnit(db, actor, s(p.get('course')), s(p.get('unit')), loadUnit));       // one interactive unit with the learner's saved progress; never the answers
      case 'units': {                                    // the interactive units of a course whose week has opened for this learner
        if (!actor) throw new Denied(403, 'Sign in to continue.');
        const id = s(p.get('course')), prog = await courseProgress(db, actor.id, id);
        if (!prog || actor.role !== 'learner') throw new Denied(404, 'Course not found.');
        const units = (await listUnits(id)).filter(u => u.week <= prog.currentWeek);
        const out = [];
        for (const u of units) { const o = await openUnit(db, actor, id, u.id, loadUnit); out.push({...u, done: o.summary.done, total: o.summary.total, complete: o.summary.complete, passed: o.summary.passed}); }
        return json({units: out});
      }
      case 'unit-stats': return json(await unitStats(db, actor, s(p.get('course')), s(p.get('unit')), loadUnit));   // trainers and academic staff only
      default: return json({error: 'Unknown operation.'}, 400);
    }
  } catch (e) { return fail(e); }
}

export async function POST(request: Request) {
  try {
    if (process.env.APP_SURFACE === 'engineering') return json({error: 'Not found.'}, 404);
    const b = await readJson(request, 32768), db = database(), actor = await sessionActor();
    switch (s(b.action, 30)) {
      case 'join-session': return json(await joinSession(db, actor, s(b.sessionId)));
      case 'submit-work': throw new Denied(404, 'Written assignments have been retired. Use quiz assessments.');
      case 'mark-week': { const cid = s(b.courseId), c = await getContent(cid); return json(await markWeekComplete(db, actor, cid, b.week, Date.now(), (c?.lessons || []).filter(l => l.id && l.week === b.week))); }
      case 'unit-answer': return json(await answerItem(db, actor, s(b.courseId), s(b.unitId), b.blockId, b.itemId, b.choice, loadUnit));
      case 'unit-step': return json(await viewStep(db, actor, s(b.courseId), s(b.unitId), b.blockId, b.step, loadUnit));
      case 'mark-lesson': { const cid = s(b.courseId), c = await getContent(cid); return json(await markLessonComplete(db, actor, cid, b.lessonId, c?.lessons || [])); }
      case 'self-check': { const cid = s(b.courseId), c = await getContent(cid); return json(await submitSelfCheck(db, actor, cid, b.lessonId, b.answers, c?.lessons || [])); }
      case 'set-interests': return json(await setInterests(db, actor, b.interests));
      case 'leave-request': return json(await requestLeave(db, actor, s(b.sessionId), b.reason));
      case 'leave-withdraw': return json(await withdrawLeave(db, actor, s(b.id)));
      case 'check-in': return json(await checkIn(db, actor, s(b.sessionId), b.code));
      case 'withdraw-guardian': return json(await withdrawGuardianConsent(db, actor, s(b.id)));
      default: return json({error: 'Unknown operation.'}, 400);
    }
  } catch (e) { return fail(e); }
}
