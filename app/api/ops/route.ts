import * as EX from '@/lib/attendance-extras';
import {scheduleMeet, removeMeet, recordingCandidates, attachRecording, sessionJoins} from '@/lib/live-meet';
import {setSessionOnline, setBatchMeeting, joinSession} from '@/lib/online';
import {Denied} from '@tech-adivas-tass/platform-kit/lib/rbac';
import {assignWritten,cancelWritten} from '@/lib/written-delivery';
import {database, sessionActor} from '@tech-adivas-tass/platform-kit/lib/security';
import * as ops from '@/lib/ops';
import * as L from '@/lib/learning';
import * as TT from '@/lib/timetable';
import {instituteInsights} from '@/lib/insights';
import {fail, json, readJson} from '../_http';
export const dynamic = 'force-dynamic';

const s = (v: unknown, n = 100) => (typeof v === 'string' ? v.trim().slice(0, n) : '');

// Staff operations: trainers (their own batches and courses) and operations/academic staff. Authorisation lives in lib/ops and lib/learning.
export async function GET(request: Request) {
  try {
    if (process.env.APP_SURFACE === 'engineering') return json({error: 'Not found.'}, 404);
    const p = new URL(request.url).searchParams, op = p.get('op'), id = s(p.get('id')), db = database(), actor = await sessionActor();
    if (['queue','submission','assignments'].includes(op || '')) throw new Denied(404, 'Written assignments have been retired. Use quiz assessments.');
    switch (op) {
      case 'batches': return json({batches: await ops.trainerBatches(db, actor), canDelete: !!actor && ['super_admin', 'institute_admin', 'admin'].includes(actor.role)});
      case 'batch-delete-check': await ops.requirePermission(db, actor, 'batches.manage'); return json({blockers: await ops.batchDeleteBlockers(db, id)});
      case 'attendance-board': return json(await ops.attendanceBoard(db, actor, Date.now(), {includeFinished: p.get('finished') === '1'}));
      case 'roster': return json(await ops.batchRoster(db, actor, id));
      case 'sessions': return json({sessions: await ops.batchSessions(db, actor, id)});
      case 'sheet': return json(await ops.attendanceSessionSheet(db, actor, id));
      case 'leave-requests': return json(await EX.listLeave(db, actor, {sessionId: id, pendingOnly: p.get('pending') === '1'}));
      case 'checkin-code': return json(await EX.currentCheckinCode(db, actor, id));
      case 'attendance-analytics': return json(await EX.attendanceAnalytics(db, actor));
      case 'attendance-requests': return json(await ops.listAttendanceRequests(db, actor, id));
      case 'rooms': return json({rooms: await ops.listRooms(db, actor)});
      case 'holidays': return json({holidays: await ops.listHolidays(db)});
      case 'timetables': return json({timetables: await TT.listTimetables(db, actor, id)});
      case 'holiday-conflicts': return json({classes: await TT.holidayConflicts(db, actor)});
      case 'pick': return json(await ops.pickLists(db, actor));
      case 'insights': return json(await instituteInsights(db, actor));
      case 'queue': return json({queue: await L.reviewQueue(db, actor)});
      case 'submission': return json({submission: await L.submissionDetail(db, actor, id)});
      case 'learner': return json(await L.learnerProgressForStaff(db, actor, id));
      case 'assignments': return json({assignments: await L.listAssignmentsForStaff(db, actor, s(p.get('course')))});
      default: return json({error: 'Unknown operation.'}, 400);
    }
  } catch (e) { return fail(e); }
}

export async function POST(request: Request) {
  try {
    if (process.env.APP_SURFACE === 'engineering') return json({error: 'Not found.'}, 404);
    const b = await readJson(request, 65536), db = database(), actor = await sessionActor();
    if (['assign-written','cancel-written','create-assignment','submit-assignment','approve-assignment','publish-assignment','review'].includes(s(b.action,40))) throw new Denied(404, 'Written assignments have been retired. Use quiz assessments.');
    switch (s(b.action, 40)) {
      case 'create-room': return json(await ops.createRoom(db, actor, b as any));
      case 'create-batch': return json(await ops.createBatch(db, actor, b as any));
      case 'update-batch': return json(await ops.updateBatch(db, actor, s(b.batchId), b as any));
      case 'delete-batch': return json(await ops.deleteBatch(db, actor, s(b.batchId)));
      case 'delete-room': return json(await ops.deleteRoom(db, actor, b as any));
      case 'update-room': return json(await ops.updateRoom(db, actor, b as any));
      case 'batch-status': return json(await ops.setBatchStatus(db, actor, s(b.batchId), s(b.status)));
      case 'add-member': return json(await ops.addMember(db, actor, s(b.batchId), s(b.studentId)));
      case 'remove-member': return json(await ops.removeMember(db, actor, s(b.batchId), s(b.studentId), b.completed === true ? 'completed' : 'withdrawn'));
      case 'transfer': return json(await ops.transferMember(db, actor, s(b.studentId), s(b.fromBatch), s(b.toBatch)));
      case 'preview-timetable': return json(await TT.previewTimetable(db, actor, s(b.batchId), b as any));
      case 'create-timetable': return json(await TT.createTimetable(db, actor, s(b.batchId), b as any, {skipConflicts: b.skipConflicts === true}));
      case 'change-timetable': return json(await TT.changeTimetable(db, actor, s(b.ruleId), b.fromDate, b as any, {skipConflicts: b.skipConflicts === true}));
      case 'end-timetable': return json(await TT.endTimetable(db, actor, s(b.ruleId), b.fromDate));
      case 'schedule': return json(await ops.scheduleSession(db, actor, b as any));
      case 'cancel-session': return json(await ops.cancelSession(db, actor, s(b.sessionId), b.reason));
      case 'reschedule': return json(await ops.rescheduleSession(db, actor, s(b.sessionId), b.starts, b.ends, b.allowHoliday === true));
      case 'set-session-online': return json(await setSessionOnline(db, actor, s(b.sessionId), b));
      case 'join-session': return json(await joinSession(db, actor, s(b.sessionId)));          // a trainer or administrator opening the link to start the class
      case 'schedule-meet': return json(await scheduleMeet(db, actor, b as any));
      case 'remove-meet': return json(await removeMeet(db, actor, s(b.sessionId)));
      case 'recording-candidates': return json(await recordingCandidates(db, actor, s(b.sessionId)));
      case 'attach-recording': return json(await attachRecording(db, actor, b as any));
      case 'session-joins': return json(await sessionJoins(db, actor, s(b.sessionId)));
      case 'set-batch-meeting': return json(await setBatchMeeting(db, actor, s(b.batchId), b.url));
      case 'decide-leave': return json(await EX.decideLeave(db, actor, s(b.id), b.decision, b.note));
      case 'make-checkin-code': return json(await EX.makeCheckinCode(db, actor, s(b.sessionId)));
      case 'request-attendance': return json(await ops.requestAttendanceApproval(db, actor, s(b.sessionId), b.entries, b.reason));
      case 'decide-attendance-request': return json(await ops.decideAttendanceRequest(db, actor, s(b.id), b.decision, b.note));
      case 'mark-attendance': return json(await ops.markAttendance(db, actor, s(b.sessionId), b.entries, Date.now(), b.reason));
      case 'set-holiday': return json(await ops.setHoliday(db, actor, b.day, b.name));
      case 'remove-holiday': return json(await ops.removeHoliday(db, actor, s(b.day)));
      case 'assign-written': return json(await assignWritten(db,actor,s(b.assignmentId),s(b.batchId)));
      case 'cancel-written': return json(await cancelWritten(db,actor,s(b.assignmentId)));
      case 'create-assignment': return json(await L.createAssignment(db, actor, {...b,deliveryMode:'batch'} as any));
      case 'submit-assignment': return json(await L.submitAssignmentForReview(db, actor, s(b.id)));
      case 'approve-assignment': return json(await L.approveAssignment(db, actor, s(b.id)));
      case 'publish-assignment': return json(await L.publishAssignment(db, actor, s(b.id)));
      case 'review': return json(await L.reviewSubmission(db, actor, s(b.submissionId), {status: b.status, score: b.score, feedback: b.feedback, competencies: b.competencies}));
      default: return json({error: 'Unknown operation.'}, 400);
    }
  } catch (e) { return fail(e); }
}
