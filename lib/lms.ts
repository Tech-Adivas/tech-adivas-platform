import {isAdminRole} from '@tech-adivas-tass/platform-kit/lib/rbac';
import {database,type Account,type Role} from '@tech-adivas-tass/platform-kit/lib/security';
import type {Definition} from './lms-bank';
export type Assessment={id:string;course_id:string;kind:string;audience:string;week:number;title:string;definition:string;state:string;version:number;opens:number;closes:number};
export type Staff={id:string;name:string;role:Role};
export async function auditEvent(staff:Staff,action:string,resource:string,detail:Record<string,unknown>={}){await database().prepare('INSERT INTO audit(id,actor,role,action,resource,created,detail) VALUES(?,?,?,?,?,?,?::jsonb)').bind(crypto.randomUUID(),staff.id,staff.role,action,resource,Date.now(),JSON.stringify(detail)).run();}
export async function teaches(staff:Staff,course:string){return isAdminRole(staff.role)||staff.role==='trainer'&&!!await database().prepare('SELECT staff_id FROM teaching WHERE staff_id=? AND course_id=?').bind(staff.id,course).first();}
export async function canReport(staff:Staff,assessment:Pick<Assessment,'kind'|'course_id'>,student:string){return isAdminRole(staff.role)||assessment.kind==='weekly'&&await teaches(staff,assessment.course_id)||assessment.kind==='career'&&staff.role==='counsellor'&&!!await database().prepare('SELECT staff_id FROM counselling WHERE staff_id=? AND student_id=?').bind(staff.id,student).first();}
export async function learnerAssessment(user:Account,id:string):Promise<Assessment|null>{
 if(user.role!=='learner'||user.must_change)return null;
 const a=await database().prepare('SELECT * FROM assessments WHERE id=? AND state=?').bind(id,'published').first<Assessment>();
 if(!a)return null;const now=Date.now();if(a.opens&&a.opens>now||a.closes&&a.closes<now)return null;
 if(a.kind==='career')return a.audience===user.audience&&(user.audience!=='school'||!!user.consent)?a:null;
 const e=await database().prepare('SELECT e.starts FROM enrolments e JOIN courses c ON c.id=e.course_id WHERE e.student_id=? AND e.course_id=? AND e.active=1 AND c.active=1').bind(user.id,a.course_id).first<{starts:number}>();
 return e&&now>=e.starts+(a.week-1)*604800000?a:null;
}
export const parseDefinition=(a:Assessment)=>JSON.parse(a.definition) as Definition;
