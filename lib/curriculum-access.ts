import type {Db} from '@tech-adivas-tass/platform-kit/lib/db-types';
import {can, type Actor} from '@tech-adivas-tass/platform-kit/lib/rbac';
export async function mayReadCurriculum(db:Db, actor:Actor|null, courseId:string):Promise<boolean> {
 if(!actor)return false;
 if(await can(db,actor,'content.edit')) {
  return actor.role!=='trainer'||!!await db.prepare('SELECT 1 AS ok FROM teaching WHERE staff_id=? AND course_id=?').bind(actor.id,courseId).first();
 }
 if(actor.role!=='learner')return false;
 return !!await db.prepare('SELECT 1 AS ok FROM enrolments e JOIN courses c ON c.id=e.course_id WHERE e.student_id=? AND e.course_id=? AND e.active=1 AND c.active=1').bind(actor.id,courseId).first();
}
