import {database, sessionActor} from '@/lib/security';
import * as quiz from '@/lib/quiz';
import {fail, json, readJson} from '../_http';
export const dynamic = 'force-dynamic';

const s = (v: unknown, n = 100) => (typeof v === 'string' ? v.trim().slice(0, n) : '');

export async function GET(request: Request) {
  try {
    if (process.env.APP_SURFACE === 'engineering') return json({error: 'Not found.'}, 404);
    const p = new URL(request.url).searchParams, op = p.get('op'), id = s(p.get('id')), course = s(p.get('course')), db = database(), actor = await sessionActor();
    switch (op) {
      case 'courses': return json({courses: await quiz.staffCourses(db, actor)});
      case 'available': return json({quizzes: await quiz.availableQuizzes(db, actor)});
      case 'attempts': return json({attempts: await quiz.myAttempts(db, actor)});
      case 'result': return json(await quiz.getResult(db, actor, id));
      case 'questions': return json({questions: await quiz.listQuestions(db, actor, course, s(p.get('status')) || undefined)});
      case 'quizzes': return json({quizzes: await quiz.listQuizzes(db, actor, course)});
      case 'staff-attempts': return json({attempts: await quiz.listAttempts(db, actor, id)});
      case 'analytics': return json(await quiz.quizAnalytics(db, actor, id));
      default: return json({error: 'Unknown operation.'}, 400);
    }
  } catch (e) { return fail(e); }
}

export async function POST(request: Request) {
  try {
    if (process.env.APP_SURFACE === 'engineering') return json({error: 'Not found.'}, 404);
    const b = await readJson(request, 65536), db = database(), actor = await sessionActor();
    switch (s(b.action, 30)) {
      // learner
      case 'start': return json(await quiz.startAttempt(db, actor, s(b.quizId)));
      case 'save': return json(await quiz.saveProgress(db, actor, s(b.attemptId), b.answers));
      case 'submit': return json(await quiz.submitAttempt(db, actor, s(b.attemptId), b.answers));
      // staff
      case 'create-question': return json(await quiz.createQuestion(db, actor, b as any));
      case 'submit-question': return json(await quiz.submitQuestionForReview(db, actor, s(b.id)));
      case 'review-question': return json(await quiz.reviewQuestion(db, actor, s(b.id), b.approve === true));
      case 'create-quiz': return json(await quiz.createQuiz(db, actor, b as any));
      case 'set-pool': return json(await quiz.setQuizPool(db, actor, s(b.quizId), Array.isArray(b.questionIds) ? b.questionIds.map(x => s(x)) : []));
      case 'submit-quiz': return json(await quiz.submitQuizForReview(db, actor, s(b.quizId)));
      case 'approve-quiz': return json(await quiz.approveQuiz(db, actor, s(b.quizId)));
      case 'publish-quiz': return json(await quiz.publishQuiz(db, actor, s(b.quizId)));
      case 'release': return json(await quiz.releaseResults(db, actor, s(b.quizId)));
      case 'override': return json(await quiz.overrideMarks(db, actor, s(b.attemptId), s(b.questionId), b.marks, b.reason));
      default: return json({error: 'Unknown operation.'}, 400);
    }
  } catch (e) { return fail(e); }
}
