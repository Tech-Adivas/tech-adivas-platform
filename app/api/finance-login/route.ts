import {consumeLogin} from '@/lib/cashflow-auth';
import {cookies} from 'next/headers';
import {database,currentStudent,randomToken,digest,limited} from '@tech-adivas-tass/platform-kit/lib/security';
import {financeRole} from '@/lib/cashflow';
import {expectedOrigin,sameOrigin} from '@tech-adivas-tass/platform-kit/lib/origin';
import {Denied} from '@tech-adivas-tass/platform-kit/lib/rbac';
import {fail} from '../_http';
export const dynamic='force-dynamic';
function origins(){const school=new URL(process.env.EDUCATION_URL||'https://adivas.org.in'),finance=new URL(process.env.FINANCE_URL||'');if(school.protocol!=='https:'||finance.protocol!=='https:'||school.origin===finance.origin)throw new Denied(404,'Finance sign-in is not configured.');return {school:school.origin,finance:finance.origin};}
function redirect(url:string,cookie?:string){return new Response(null,{status:303,headers:{Location:url,'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer',...(cookie?{'Set-Cookie':cookie}:{})}});}
export async function GET(request:Request){try{
 const {school,finance}=origins(),q=new URL(request.url).searchParams,op=q.get('op'),origin=expectedOrigin(request),db=database();
 if(op==='start'&&origin===finance){const state=randomToken();return redirect(school+'/api/finance-login?op=authorize&state='+state,`finance_login_state=${state}; Path=/api/finance-login; HttpOnly; Secure; SameSite=Lax; Max-Age=120`);}
 if(op==='authorize'&&origin===school){
  const user=await currentStudent();const state=q.get('state');if(!state||!(/^[a-f0-9]{64}$/).test(state))throw new Denied(400,'Restart finance sign-in.');
  if(!user||user.must_change)return redirect(school+'/learn?next='+encodeURIComponent('/api/finance-login?op=authorize&state='+state));
  await financeRole(db,user);if(await limited('finance-handoff:'+user.id,20,60000))throw new Denied(429,'Please wait a minute.');
  const token=(await cookies()).get('adivas_session')?.value;if(!token)throw new Denied(403);
  // Step-up: the school sign-in has no authenticator code for this person, so ask for one now (only company cash flow needs it). The session goes back to pending for 15 minutes; verifying promotes it and records the proof.
  const proof=await db.prepare('SELECT mfa_verified_at FROM sessions WHERE hash=?').bind(await digest(token)).first<any>();
  if(!proof?.mfa_verified_at){await db.prepare('UPDATE sessions SET mfa_ok=0,expires=? WHERE hash=?').bind(Date.now()+900000,await digest(token)).run();return redirect(school+'/learn/finance-verify?state='+state);}
  const code=randomToken();await db.prepare('INSERT INTO finance_login_codes(code_hash,state_hash,source_session,expires) VALUES(?,?,?,?)').bind(await digest(code),await digest(state),await digest(token),Date.now()+60000).run();
  return redirect(finance+'/api/finance-login?op=callback&code='+code+'&state='+state);
 }
 if(op==='callback'&&origin===finance){
  const state=q.get('state'),code=q.get('code'),saved=(await cookies()).get('finance_login_state')?.value;
  if(!saved||state!==saved||!code||!(/^[a-f0-9]{64}$/).test(code))throw new Denied(403,'Restart finance sign-in.');
  const token=randomToken(),now=Date.now();
  const row=await consumeLogin(db,await digest(code),await digest(state),await digest(token),now);
  if(!row)throw new Denied(403,'Sign-in expired. Restart from the finance website.');
  const response=redirect(finance+'/finance',`adivas_session=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=28800`);
  response.headers.append('Set-Cookie','finance_login_state=; Path=/api/finance-login; HttpOnly; Secure; SameSite=Lax; Max-Age=0');return response;
 }
 throw new Denied(404);
}catch(e){return fail(e);}}
export async function POST(request:Request){try{const {finance}=origins();if(expectedOrigin(request)!==finance||!sameOrigin(request))throw new Denied(403);const token=(await cookies()).get('adivas_session')?.value;if(token)await database().prepare('DELETE FROM sessions WHERE hash=?').bind(await digest(token)).run();return redirect(finance+'/finance','adivas_session=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0');}catch(e){return fail(e);}}
