import type {Actor} from '@tech-adivas-tass/platform-kit/lib/rbac';
/** A shared description of the existing academic transitions; API services still enforce every permission. */
export function assessmentActions(item:{state:string;created_by:string;ready?:boolean},actor:Actor,permissions:{manage:boolean;review:boolean;assign:boolean}) {
 return {submit:permissions.manage&&item.state==='draft'&&item.ready!==false,
 approve:permissions.review&&item.ready!==false&&item.state==='under_review'&&item.created_by!==actor.id,
 publish:permissions.manage&&item.state==='approved',assign:permissions.assign&&item.state==='published'};
}
/** Batch tasks require an explicit delivery; historical course-wide tasks retain their existing visibility. */
export const assignmentApplies=(a:string,student:string)=>`(${a}.delivery_mode='course' OR EXISTS(SELECT 1 FROM assignment_batches d JOIN batch_members m ON m.batch_id=d.batch_id WHERE d.assignment_id=${a}.id AND d.status='active' AND m.student_id=${student} AND m.status IN ('active','completed')))`;
