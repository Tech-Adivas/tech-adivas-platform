import { cookies } from 'next/headers';
import { database, platformOwner, passwordIterations } from './platform';
export { database, passwordIterations } from './platform';
import {staffRoles, isAdminRole, type Role as RbacRole} from './rbac';
export type Role = RbacRole;
export type Account = {id:string;name:string;email:string;phone:string;place:string;must_change:number;role:Role;audience:string;consent:number;/** Every role this account may act as (main role first). */roles?:Role[];/** The account's main role; `role` is the one acted as in this sign-in. */homeRole?:Role};
export {randomToken,digest,passwordHash,equalHash} from './passwords';
import {digest} from './passwords';
const STAFF_IDLE_MS=60*60*1000;
const LEARNER_IDLE_MS=48*60*60*1000;   // learners and parents also sign in again after two days without using the site (the 7-day limit still applies)
export const sessionTtlMs=(role:string)=>(role==='learner'||role==='parent'?7*24*3600:8*3600)*1000;
/** Full sessions only: MFA must be satisfied (mfa_ok=1) and staff sessions expire after an hour without use. */
export async function currentStudent(){
 const token=(await cookies()).get('adivas_session')?.value;if(!token)return null;
 const hash=await digest(token),now=Date.now();
 const row=await database().prepare('SELECT s.id,s.name,s.email,s.phone,s.place,s.must_change,s.role,s.audience,s.consent,EXISTS(SELECT 1 FROM finance_access f WHERE f.user_id=s.id) AS finance_granted,x.mfa_verified_at,x.last_seen,x.active_role FROM students s JOIN sessions x ON x.student_id=s.id WHERE x.hash=? AND x.expires>? AND x.mfa_ok=1 AND s.active=1').bind(hash,now).first<any>();
 if(!row)return null;
 const{last_seen,active_role,finance_granted,mfa_verified_at,...user}=row;
 if(process.env.APP_SURFACE==='finance'&&finance_granted&&!mfa_verified_at){await database().prepare('DELETE FROM sessions WHERE hash=?').bind(hash).run();return null;}
 if(((staffRoles as string[]).includes(user.role)||(process.env.APP_SURFACE==='finance'&&finance_granted))&&last_seen&&now-last_seen>STAFF_IDLE_MS){await database().prepare('DELETE FROM sessions WHERE hash=?').bind(hash).run();return null;}
 if((user.role==='learner'||user.role==='parent')&&last_seen&&now-last_seen>LEARNER_IDLE_MS){await database().prepare('DELETE FROM sessions WHERE hash=?').bind(hash).run();return null;}
 if(now-(last_seen||0)>60000)await database().prepare('UPDATE sessions SET last_seen=? WHERE hash=?').bind(now,hash).run();
 // Extra roles are granted by a super administrator; the person picks which one to act as. Permissions never combine.
 if((staffRoles as string[]).includes(user.role)){
  const extra=(await database().prepare('SELECT role FROM user_roles WHERE user_id=?').bind(user.id).all<{role:Role}>()).results.map(r=>r.role).filter(r=>r!==user.role&&(staffRoles as string[]).includes(r));
  const roles=[user.role as Role,...extra];
  const homeRole=user.role as Role;
  return {...user,homeRole,roles,role:(active_role&&roles.includes(active_role)?active_role:homeRole)} as Account;
 }
 return user as Account;
}
/** Choose which of the account's roles to act as for this sign-in. Only roles the account holds are accepted. Returns the role now active. */
export async function switchActiveRole(role:string):Promise<Role>{
 const token=(await cookies()).get('adivas_session')?.value,user=await currentStudent();
 if(!token||!user||!user.roles||!(user.roles as string[]).includes(role))throw new Error('ROLE_NOT_HELD');
 await database().prepare('UPDATE sessions SET active_role=? WHERE hash=?').bind(role,await digest(token)).run();
 await database().prepare('INSERT INTO audit(id,actor,role,action,resource,created) VALUES(?,?,?,?,?,?)').bind(crypto.randomUUID(),user.id,user.homeRole||user.role,'role-switch',role,Date.now()).run();
 return role as Role;
}
/** Any live session, including one still waiting for its second factor. Used only by the MFA endpoints. */
export async function sessionRecord(){
 const token=(await cookies()).get('adivas_session')?.value;if(!token)return null;
 const hash=await digest(token);
 const row=await database().prepare('SELECT s.id,s.email,s.role,x.hash,x.mfa_ok FROM students s JOIN sessions x ON x.student_id=s.id WHERE x.hash=? AND x.expires>? AND s.active=1').bind(hash,Date.now()).first<{id:string;email:string;role:Role;hash:string;mfa_ok:number}>();
 return row;
}
export async function staffIdentity():Promise<{id:string;name:string;role:Role}|null>{
 if(await platformOwner())return {id:'sites-owner',name:'Institute owner',role:'admin'};
 const user=await currentStudent();
 return user&&!user.must_change&&(staffRoles as string[]).includes(user.role)?user:null;
}
/** Signed-in, password-set user of ANY role (learner, parent, staff). Used by services that do their own permission checks. */
export async function sessionActor():Promise<{id:string;role:Role}|null>{
 const user=await currentStudent();
 return user&&!user.must_change?{id:user.id,role:user.role}:null;
}
export async function isAdmin(){return isAdminRole((await staffIdentity())?.role);}
export async function limited(key:string,max:number,window=900000){const now=Date.now();await database().prepare('INSERT INTO limits(key,count,until) VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET count=CASE WHEN limits.until<? THEN 1 ELSE limits.count+1 END,until=CASE WHEN limits.until<? THEN ? ELSE limits.until END').bind(await digest(key),now+window,now,now,now+window).run();const row=await database().prepare('SELECT count FROM limits WHERE key=?').bind(await digest(key)).first<{count:number}>();return !!row&&row.count>max;}

/** Engineering (company) surface identity: the platform owner, or an administrator signed in to the engineering surface. */
export async function businessIdentity(){
 if(await platformOwner())return {id:'sites-owner',name:'Company owner',role:'admin' as const};
 if(process.env.APP_SURFACE!=='engineering')return null;
 const user=await currentStudent();return user?.role==='admin'&&!user.must_change?user:null;
}
