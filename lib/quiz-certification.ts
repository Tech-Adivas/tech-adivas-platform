import type {Db} from '@tech-adivas-tass/platform-kit/lib/db-types';
import {releasedNow} from './quiz';
import type {CertificationPolicy} from './course-content';

/** Quiz-only completion uses published graded quizzes and released, passing attempts.
 * No published graded quizzes is a blocking configuration gap, never an automatic pass.
 * Old weighted policies remain on hold until their academic replacement is reviewed.
 */
export async function quizCertificateChecks(db:Db,studentId:string,courseId:string,now=Date.now(),policy?:CertificationPolicy|null){
 const quizzes=(await db.prepare("SELECT id,title,pass_percent,results_release,closes FROM quizzes WHERE course_id=? AND state='published' AND kind IN ('weekly','module_test','mid_course','final') ORDER BY week,title").bind(courseId).all<any>()).results;
 const attempts=(await db.prepare("SELECT t.quiz_id,t.score,t.max_score,t.released,t.window_closes FROM quiz_attempts t JOIN quizzes q ON q.id=t.quiz_id WHERE t.student_id=? AND q.course_id=? AND t.status='submitted'").bind(studentId,courseId).all<any>()).results;
 // A learner in a batch can only take the quizzes assigned to that batch (graded quizzes are assignment-only), so a published quiz that was never assigned to their batch cannot be required of them:
 // otherwise one unassigned quiz would block certification for good, with no way to waive it. Learners with no batch (self-paced) keep the full list.
 const batchIds=(await db.prepare("SELECT DISTINCT m.batch_id FROM batch_members m JOIN batches b ON b.id=m.batch_id WHERE m.student_id=? AND b.course_id=?").bind(studentId,courseId).all<{batch_id:string}>()).results.map(r=>r.batch_id);
 let required=quizzes,notAssigned=0;
 if(batchIds.length){
  const assigned=new Set((await db.prepare(`SELECT DISTINCT quiz_id FROM quiz_assignments WHERE batch_id IN (${batchIds.map(()=>'?').join(',')})`).bind(...batchIds).all<{quiz_id:string}>()).results.map(r=>r.quiz_id));
  required=quizzes.filter(q=>assigned.has(q.id)||attempts.some(a=>a.quiz_id===q.id));notAssigned=quizzes.length-required.length;
 }
 const unassignedAll=batchIds.length>0&&quizzes.length>0&&required.length===0;
 const remaining=required.filter(q=>!attempts.some(a=>a.quiz_id===q.id&&releasedNow(a,q,now)&&a.max_score>0&&100*a.score/a.max_score>=q.pass_percent));
 const checks=[{name:'Graded quiz assessments published',ok:quizzes.length>0,detail:quizzes.length?`${quizzes.length} published graded quizzes`:'Academic staff must publish graded quiz assessments before certification.',blocking:true},
 {name:'All graded quiz assessments passed',ok:required.length>0&&remaining.length===0,detail:unassignedAll?'No graded quiz has been assigned to this learner\'s batch yet. Academic staff assign quizzes to batches; or issue with a recorded reason.':remaining.length?`Not yet passed with released results: ${remaining.map(q=>q.title).join('; ')}`:required.length?`Every graded quiz assigned to the learner meets its configured pass mark${notAssigned?` (${notAssigned} published quiz${notAssigned===1?' is':'zes are'} not assigned to this batch and not required)`:''}.`:'No graded quizzes available.',blocking:!unassignedAll}];
 if(courseId==='data-analytics-power-bi'||policy?.components?.length)checks.push({name:'Replacement certification policy reviewed',ok:false,detail:'Academic review of the replacement quiz-based certification policy is pending. Existing certificates remain valid.',blocking:true});
 return checks;
}
