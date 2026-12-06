import type {Db} from '@tech-adivas-tass/platform-kit/lib/db-types';
import {Denied,requirePermission,type Actor} from '@tech-adivas-tass/platform-kit/lib/rbac';
import {attendanceSummary} from './ops';
import {releasedNow} from './quiz';

export async function academicCourses(db:Db,actor:Actor|null){
 if(!actor)throw new Denied(403,'Sign in to continue.');
 if(actor.role==='learner')return (await db.prepare('SELECT c.id,c.title,c.weeks FROM courses c JOIN enrolments e ON e.course_id=c.id WHERE e.student_id=? AND e.active=1 AND c.active=1 ORDER BY c.title').bind(actor.id).all<any>()).results;
 await requirePermission(db,actor,'progress.read');
 return (await db.prepare(`SELECT c.id,c.title,c.weeks FROM courses c WHERE c.active=1 ${actor.role==='trainer'?'AND EXISTS(SELECT 1 FROM teaching t WHERE t.course_id=c.id AND t.staff_id=?)':''} ORDER BY c.title`).bind(...(actor.role==='trainer'?[actor.id]:[])).all<any>()).results;
}
export async function readGradebook(db:Db,actor:Actor|null,courseId:string,studentId=''){
 const courses=await academicCourses(db,actor);
 if(!courses.some(c=>c.id===courseId))throw new Denied(404,'Course not found.');
 const self=actor!.role==='learner';
 if(self&&studentId&&studentId!==actor!.id)throw new Denied(404,'Learner not found.');
 const learners=(await db.prepare(`SELECT u.id,u.name FROM students u JOIN enrolments e ON e.student_id=u.id WHERE e.course_id=? AND e.active=1 AND u.role='learner' AND u.active=1 ${self?'AND u.id=?':actor!.role==='trainer'?"AND EXISTS(SELECT 1 FROM batch_members m JOIN batches b ON b.id=m.batch_id WHERE m.student_id=u.id AND b.course_id=e.course_id AND b.trainer_id=? AND m.status IN ('active','completed'))":''} ORDER BY u.name,u.id`).bind(courseId,...(self||actor!.role==='trainer'?[actor!.id]:[])).all<any>()).results;
 const selected=studentId||learners[0]?.id;
 if(selected&&!learners.some(l=>l.id===selected))throw new Denied(404,'Learner not found.');
 if(!selected)return {learners,studentId:'',entries:[],attendance:null};
 const [quiz,legacy,pending,attendance]=await Promise.all([
 db.prepare('SELECT t.id,q.title,q.week,q.results_release,q.closes,t.window_closes,t.attempt_no,t.status,t.score,t.max_score,t.released,t.submitted_at FROM quiz_attempts t JOIN quizzes q ON q.id=t.quiz_id WHERE q.course_id=? AND t.student_id=? ORDER BY q.week,t.attempt_no').bind(courseId,selected).all<any>(),
 db.prepare("SELECT s.id,a.title,a.week,s.reviewed_at,s.review_score,(s.report::jsonb->>'knowledgeScore') AS knowledge_score,(s.report::jsonb->>'knowledgeTotal') AS knowledge_total FROM submissions s JOIN assessments a ON a.id=s.assessment_id WHERE a.course_id=? AND a.kind='weekly' AND s.student_id=? ORDER BY a.week").bind(courseId,selected).all<any>(),
 db.prepare("SELECT d.id,q.title,q.week FROM quiz_assignments d JOIN quizzes q ON q.id=d.quiz_id JOIN batch_members m ON m.batch_id=d.batch_id WHERE q.course_id=? AND m.student_id=? AND m.status IN ('active','completed') AND d.status='active' AND NOT EXISTS(SELECT 1 FROM quiz_attempts t WHERE t.quiz_id=q.id AND t.student_id=m.student_id AND (t.assignment_id=d.id OR t.assignment_id IS NULL))").bind(courseId,selected).all<any>(),
 attendanceSummary(db,selected,undefined,courseId)
 ]);
 const entries:any[]=[];
 const add=(e:any)=>entries.push({...e,percent:typeof e.score==='number'&&Number.isFinite(e.score)&&e.maximum>0?Math.round(e.score/e.maximum*1000)/10:null});
 for(const q of quiz.results){const released=releasedNow(q,q),visible=!self||released;add({id:'quiz:'+q.id,source:'Quiz',title:q.title,week:q.week,attempt:q.attempt_no,status:q.status==='in_progress'?'In progress':released?'Released':'Awaiting release',score:visible&&q.status==='submitted'?q.score:null,maximum:q.max_score,released});}
 for(const p of pending.results)add({id:'delivery:'+p.id,source:'Quiz',title:p.title,week:p.week,attempt:null,status:'Not started',score:null,maximum:null,released:false});
 for(const p of legacy.results){const visible=!self||!!p.reviewed_at;add({id:'legacy-knowledge:'+p.id,source:'Weekly paper · knowledge',title:p.title,week:p.week,attempt:1,status:p.reviewed_at?'Reviewed':'Awaiting feedback',score:visible?Number(p.knowledge_score):null,maximum:Number(p.knowledge_total),released:!!p.reviewed_at});if(p.review_score!==null)add({id:'legacy-practical:'+p.id,source:'Legacy paper · practical',title:p.title,week:p.week,attempt:1,status:p.reviewed_at?'Reviewed':'Awaiting feedback',score:visible?p.review_score:null,maximum:10,released:!!p.reviewed_at});}
 entries.sort((a,b)=>a.week-b.week||a.title.localeCompare(b.title)||(a.attempt||0)-(b.attempt||0));
 return {learners,studentId:selected,entries,attendance};
}

/** Same accepted assignment records feed the weighted gradebook and certificate policy. */
export async function certificationGradeRows(db:Db,studentId:string,courseId:string){
 return (await db.prepare("SELECT a.code,a.title,s.score,s.status FROM assignments a LEFT JOIN assignment_submissions s ON s.assignment_id=a.id AND s.student_id=? WHERE a.course_id=? AND a.code<>'' AND a.state='published'").bind(studentId,courseId).all<{code:string;title:string;score:number|null;status:string|null}>()).results;
}
