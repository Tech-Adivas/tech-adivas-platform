import type {Db} from './db-types';
import {releasedNow} from './quiz';
import type {CertificationPolicy} from './course-content';

/** Quiz-only completion uses published graded quizzes and released, passing attempts.
 * No published graded quizzes is a blocking configuration gap, never an automatic pass.
 * Old weighted policies remain on hold until their academic replacement is reviewed.
 */
export async function quizCertificateChecks(db:Db,studentId:string,courseId:string,now=Date.now(),policy?:CertificationPolicy|null){
 const quizzes=(await db.prepare("SELECT id,title,pass_percent,results_release,closes FROM quizzes WHERE course_id=? AND state='published' AND kind IN ('weekly','module_test','mid_course','final') ORDER BY week,title").bind(courseId).all<any>()).results;
 const attempts=(await db.prepare("SELECT t.quiz_id,t.score,t.max_score,t.released,t.window_closes FROM quiz_attempts t JOIN quizzes q ON q.id=t.quiz_id WHERE t.student_id=? AND q.course_id=? AND t.status='submitted'").bind(studentId,courseId).all<any>()).results;
 const remaining=quizzes.filter(q=>!attempts.some(a=>a.quiz_id===q.id&&releasedNow(a,q,now)&&a.max_score>0&&100*a.score/a.max_score>=q.pass_percent));
 const checks=[{name:'Graded quiz assessments published',ok:quizzes.length>0,detail:quizzes.length?`${quizzes.length} published graded quizzes`:'Academic staff must publish graded quiz assessments before certification.',blocking:true},
 {name:'All graded quiz assessments passed',ok:quizzes.length>0&&remaining.length===0,detail:remaining.length?`Not yet passed with released results: ${remaining.map(q=>q.title).join('; ')}`:quizzes.length?'Every published graded quiz meets its configured pass mark.':'No graded quizzes available.',blocking:true}];
 if(courseId==='data-analytics-power-bi'||policy?.components?.length)checks.push({name:'Replacement certification policy reviewed',ok:false,detail:'Academic review of the replacement quiz-based certification policy is pending. Existing certificates remain valid.',blocking:true});
 return checks;
}
