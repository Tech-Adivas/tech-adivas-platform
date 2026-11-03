import { cookies } from 'next/headers';
import { database, platformOwner, passwordIterations } from './platform';
export { database, passwordIterations } from './platform';
import {staffRoles, type Role as RbacRole} from './rbac';
export type Role = RbacRole;
export type Account = {id:string;name:string;email:string;phone:string;place:string;must_change:number;role:Role;audience:string;consent:number};
const enc=new TextEncoder();
export function randomToken(size=32){return Array.from(crypto.getRandomValues(new Uint8Array(size)),n=>n.toString(16).padStart(2,'0')).join('');}
export async function digest(value:string){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(value))),n=>n.toString(16).padStart(2,'0')).join('');}
export async function passwordHash(password:string,salt:string,iterations=passwordIterations){const key=await crypto.subtle.importKey('raw',enc.encode(password),'PBKDF2',false,['deriveBits']);return Array.from(new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:enc.encode(salt),iterations},key,256)),n=>n.toString(16).padStart(2,'0')).join('');}
export function equalHash(a:string,b:string){let difference=a.length^b.length;for(let i=0;i<Math.max(a.length,b.length);i++)difference|=(a.charCodeAt(i)||0)^(b.charCodeAt(i)||0);return difference===0;}
export async function currentStudent(){const token=(await cookies()).get('adivas_session')?.value;if(!token)return null;return database().prepare('SELECT s.id,s.name,s.email,s.phone,s.place,s.must_change,s.role,s.audience,s.consent FROM students s JOIN sessions x ON x.student_id=s.id WHERE x.hash=? AND x.expires>? AND s.active=1').bind(await digest(token),Date.now()).first<Account>();}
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
export async function isAdmin(){return (await staffIdentity())?.role==='admin';}
export async function limited(key:string,max:number,window=900000){const now=Date.now();await database().prepare('INSERT INTO limits(key,count,until) VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET count=CASE WHEN limits.until<? THEN 1 ELSE limits.count+1 END,until=CASE WHEN limits.until<? THEN ? ELSE limits.until END').bind(await digest(key),now+window,now,now,now+window).run();const row=await database().prepare('SELECT count FROM limits WHERE key=?').bind(await digest(key)).first<{count:number}>();return !!row&&row.count>max;}
