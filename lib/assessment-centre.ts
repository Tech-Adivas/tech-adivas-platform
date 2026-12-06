import type {Db} from '@tech-adivas-tass/platform-kit/lib/db-types';
import {can,Denied,type Actor} from '@tech-adivas-tass/platform-kit/lib/rbac';
import {academicCourses} from './gradebook';
import {assessmentActions} from './assessment-policy';
import {preparedQuizPools} from './prepared-quiz-pools';
import * as Q from './quiz';
import * as L from './learning';

export async function assessmentCentre(db:Db,actor:Actor|null,courseId:string){
 const courses=await academicCourses(db,actor);
 if(actor?.role==='learner'||!courses.some(c=>c.id===courseId))throw new Denied(403,'Staff course access is required.');
 const [manageQuiz,manageWritten,review,assign]=await Promise.all(['quizzes.manage','assignments.manage','content.approve','quizzes.assign'].map(p=>can(db,actor,p as any)));
 const quizzes=(await db.prepare('SELECT q.id,q.title,q.week,q.state,q.created_by,q.pool_size,q.duration_minutes,q.pass_percent,q.max_attempts,q.results_release,ARRAY(SELECT question_id FROM quiz_pool WHERE quiz_id=q.id ORDER BY question_id) AS pool_ids,(SELECT count(*)::int FROM quiz_pool p WHERE p.quiz_id=q.id) AS pool FROM quizzes q WHERE q.course_id=? ORDER BY q.week,q.title').bind(courseId).all<any>()).results;
 const written=(await db.prepare('SELECT id,title,week,state,created_by,kind,delivery_mode,due FROM assignments WHERE course_id=? ORDER BY week,title').bind(courseId).all<any>()).results;
 const legacy=(await db.prepare("SELECT id,title,week,state FROM assessments WHERE course_id=? AND kind='weekly' ORDER BY week,title").bind(courseId).all<any>()).results;
 return {items:[...quizzes.map(q=>({...q,source:'quiz',kind:'Quiz',delivery:'Batch assignment',actions:assessmentActions({...q,ready:q.pool>=q.pool_size},actor!,{manage:manageQuiz,review,assign})})),...written.map(a=>({...a,source:'written',kind:a.kind==='lab'?'Practical lab':'Written assignment',delivery:a.delivery_mode==='batch'?'Batch assignment':'Historical course-wide delivery',actions:assessmentActions(a,actor!,{manage:manageWritten,review,assign:a.delivery_mode==='batch'&&assign})})),...legacy.map(a=>({...a,source:'legacy',kind:'Legacy paper',delivery:'Preserved legacy record',actions:{}}))].filter(item=>item.source!=='written').sort((a,b)=>a.week-b.week||a.title.localeCompare(b.title)),canCreateQuiz:manageQuiz,canCreateWritten:false};
}
export async function assessmentTransition(db:Db,actor:Actor|null,courseId:string,source:string,id:string,action:string){
 const data=await assessmentCentre(db,actor,courseId);const item=data.items.find(x=>x.source===source&&x.id===id);
 if(!item||(item.actions as any)[action]!==true)throw new Denied(403,'This action is not available for your role or the assessment state.');
 if(source==='quiz'){
  if(action==='submit')return Q.submitQuizForReview(db,actor,id);if(action==='approve')return Q.approveQuiz(db,actor,id);if(action==='publish')return Q.publishQuiz(db,actor,id);
 }else if(source==='written'){
  if(action==='submit')return L.submitAssignmentForReview(db,actor,id);if(action==='approve')return L.approveAssignment(db,actor,id);if(action==='publish')return L.publishAssignment(db,actor,id);
 }
 throw new Denied(400,'Choose a valid academic transition.');
}

export async function assessmentPreview(db:Db,actor:Actor|null,courseId:string,source:string,id:string){
 const data=await assessmentCentre(db,actor,courseId);const item=data.items.find(x=>x.source===source&&x.id===id);if(!item)throw new Denied(404,'Assessment not found.');
 if(source==='quiz'){
  const saved=(item as any).pool_ids as string[];const ids=saved.length?saved:(preparedQuizPools[id]?.courseId===courseId?preparedQuizPools[id].questionIds:[]);
  const questions=await Q.listQuestions(db,actor,courseId);return {questions:ids.map(id=>questions.find(q=>q.id===id)).filter(Boolean),prepared:!saved.length,missing:ids.filter(id=>!questions.some(q=>q.id===id)).length};
 }
 if(source==='written'){const a=await db.prepare('SELECT brief,rubric,expected_outcome FROM assignments WHERE id=?').bind(id).first<any>();return {brief:a.brief,rubric:JSON.parse(a.rubric),outcome:a.expected_outcome};}
 const a=await db.prepare('SELECT definition FROM assessments WHERE id=?').bind(id).first<any>();return {legacy:JSON.parse(a.definition)};
}
