import {hasCompanyFinance} from '@/lib/finance-auth-policy';
import {logFailure} from '@/app/api/_http';
import {Denied,isAdminRole} from '@tech-adivas-tass/platform-kit/lib/rbac';
import {moduleVideosEnabled} from '@/lib/features';
import {followupMoved} from '@/lib/cutover';
import {setExtraRoles} from '@tech-adivas-tass/platform-kit/lib/roles';
import {Invalid} from '@tech-adivas-tass/platform-kit/lib/invalid';
import {saveEnquiry} from '@/lib/enquiry';
import {currentStudent,database,digest,equalHash,isAdmin,staffIdentity,limited,passwordHash,randomToken,passwordIterations} from '@tech-adivas-tass/platform-kit/lib/security';
import {passwordProblem} from '@tech-adivas-tass/platform-kit/lib/passwords';
import {networkKey} from '@tech-adivas-tass/platform-kit/lib/platform';
import {withVersion,checkVersion,ACCOUNT_FIELDS} from '@tech-adivas-tass/platform-kit/lib/concurrency';
import {auditEvent} from '@/lib/lms';
import {allRoles} from '@tech-adivas-tass/platform-kit/lib/rbac';
import {publicBaseUrl,sameOrigin} from '@tech-adivas-tass/platform-kit/lib/origin';
import {inviteUser,resendInvite,adminResetLink,mayCreateRole} from '@tech-adivas-tass/platform-kit/lib/invite';
import {mfaEnabled,mfaApplies,needsMfa,strongSignIn} from '@/lib/mfa';
import * as V from '@tech-adivas-tass/platform-kit/lib/validate';
import {bulkInvite} from '@/lib/bulk-invite';
import {cleanStrings} from '@/lib/safe-input';
import {createLead} from '@/lib/leads';
export const dynamic='force-dynamic';
const cookie=(token:string,age=604800)=>`adivas_session=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${age}`;
function json(data:unknown,status=200,headers:Record<string,string>={}){logFailure(status,data);return Response.json(data,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff',...headers}});}
const text=(value:unknown,max=500)=>typeof value==='string'?value.trim().slice(0,max):'';
const profileRules=(b:Record<string,unknown>,roleDefault:string)=>V.check({name:V.name(b.name),email:V.email(b.email),phone:V.phone(b.phone),place:V.placeName(b.place,'Place'),role:V.oneOf(text(b.role)||roleDefault,allRoles as readonly string[],'Account role'),audience:V.oneOf(text(b.audience)||(roleDefault?'college':''),['school','college','professional'] as const,'Learner pathway')});
const validEmail=(value:string)=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)&&value.length<=200;
export async function GET(request:Request){try{
 if(process.env.APP_SURFACE==='engineering')return json({error:'Not found.'},404);
 const op=new URL(request.url).searchParams.get('op');
 if(op==='questions')return json({error:'Use the assigned assessment in the learning portal.'},410);
 if(op==='admin'){if(!await isAdmin())return json({error:'Administrator access is required.'},403);const db=database();const [students,enquiries,attempts]=await Promise.all([db.prepare('SELECT id,name,email,phone,place,role,audience,active,created FROM students ORDER BY created DESC LIMIT 500').all(),db.prepare("SELECT * FROM enquiries WHERE interest LIKE 'ADIVAS:%' ORDER BY created DESC LIMIT 200").all(),db.prepare('SELECT a.week,a.score,a.total,a.created,s.name,s.email FROM attempts a JOIN students s ON s.id=a.student_id ORDER BY a.created DESC LIMIT 200').all()]);return json({students:withVersion(students.results as any[],ACCOUNT_FIELDS),enquiries:enquiries.results,attempts:attempts.results});}
 const student=await currentStudent();if(!student)return json({student:null,admin:await isAdmin(),completed:[],attempts:[]});
 // Legacy clients also receive receipts only. No learner result fields are returned.
 const completed=(await database().prepare('SELECT lesson_id FROM progress WHERE student_id=?').bind(student.id).all<{lesson_id:string}>()).results.map(x=>x.lesson_id);
 const attempts=(await database().prepare('SELECT id,week,created FROM attempts WHERE student_id=? ORDER BY created DESC').bind(student.id).all()).results;
 return json({student,completed,attempts,admin:await isAdmin(),features:{moduleVideos:moduleVideosEnabled(),followupMoved:followupMoved()}});
 }catch(e){console.error('API error portal:',e instanceof Error?e.message:'unknown');return json({error:'The portal is temporarily unavailable.'},503);}}
export async function POST(request:Request){try{
 if(!sameOrigin(request))return json({error:'Request origin is not allowed.'},403);
 if(!request.headers.get('content-type')?.includes('application/json'))return json({error:'Use a JSON request.'},415);
 const raw=await request.text();if(raw.length>200000)return json({error:'The request is too large.'},413);let b:any;try{b=JSON.parse(raw);}catch(e){console.error('API error portal:',e instanceof Error?e.message:'unknown');return json({error:'Invalid request.'},400);}if(!b||typeof b!=='object'||Array.isArray(b))return json({error:'Invalid request.'},400);if(!cleanStrings(b))return json({error:'The request contains characters that are not allowed.'},400);if(raw.length>8192&&b.action!=='admin-bulk-invite')return json({error:'The request is too large.'},413);
 const action=text(b.action,30),db=database(),ip=networkKey(request);
 if(process.env.APP_SURFACE==='engineering'&&(action!=='enquiry'||b.education))return json({error:'Not found.'},404);
 if(action==='quiz')return json({error:'Use the assigned assessment. Reports are private to authorised staff.'},410);
 if(action==='login'){
  const email=text(b.email,200).toLowerCase(),password=typeof b.password==='string'?b.password:'';
  if(!validEmail(email)||password.length>128||!password)return json({error:'Enter your email and password.'},400);
  if(await limited('login-ip:'+ip,['anonymous','gateway'].includes(ip)?3000:30)||await limited('login:'+email+':'+ip,10)||await limited('login-account:'+email,60))return json({error:'Too many attempts. Try again in 15 minutes.'},429);
  const row=await db.prepare('SELECT * FROM students WHERE email=?').bind(email).first<any>();const hash=await passwordHash(password,row?.salt||'adivas-unknown-user-salt',row?.hash_iterations||passwordIterations);
  if(!row||!row.active||!equalHash(hash,row.password_hash))return json({error:'Email or password is incorrect. Contact the institute if you need access.'},401);
  if(row.role==='recruiter')return json({error:'This type of account is no longer used. Please contact the institute if you need access.'},403);   // the recruiter portal was retired
  const token=randomToken(),age=row.role==='learner'?604800:28800;
  const enrolled=mfaApplies(row.role)&&await mfaEnabled(db,row.id),mfa=enrolled?'required':needsMfa(row.role)?'setup':null,ttl=mfa?900:age;
  // Super admin and Finance need a 12+ character password: a shorter or common one must be replaced straight after this sign-in.
  if(strongSignIn(row.role)&&passwordProblem(password,row.role)&&!row.must_change)await db.prepare('UPDATE students SET must_change=1 WHERE id=?').bind(row.id).run();   // a pending session lasts 15 minutes
  await db.batch([db.prepare('DELETE FROM sessions WHERE expires<?').bind(Date.now()),db.prepare('INSERT INTO sessions(hash,student_id,expires,mfa_ok,last_seen) VALUES(?,?,?,?,?)').bind(await digest(token),row.id,Date.now()+ttl*1000,mfa?0:1,Date.now()),
   // at most five live sessions per account: signing in on a sixth device ends the least recently used one
   db.prepare('DELETE FROM sessions WHERE student_id=? AND hash NOT IN (SELECT hash FROM sessions WHERE student_id=? ORDER BY last_seen DESC LIMIT 5)').bind(row.id,row.id)]);
  return json({ok:true,mfa},200,{'Set-Cookie':cookie(token,ttl)});
 }
 if(action==='logout'){const token=request.headers.get('cookie')?.match(/(?:^|;\s*)adivas_session=([^;]+)/)?.[1];if(token)await db.prepare('DELETE FROM sessions WHERE hash=?').bind(await digest(token)).run();return json({ok:true},200,{'Set-Cookie':cookie('',0)});}
 if(action==='enquiry'){
  if(text(b.website))return json({ok:true});if(await limited('enquiry:'+(process.env.APP_SURFACE||'sites')+':'+ip,ip==='gateway'?100:5,3600000))return json({error:'Please try again later or contact us by email.'},429);
  await saveEnquiry(db,b,!!b.education);
  // A school enquiry also becomes a counsellor lead (assigned, with a reply deadline), so it is never only an email. The contact form already sent its confirmation, so the lead sends none.
  if(b.education)await createLead(db,{name:b.name,phone:b.phone,email:b.email,courseId:typeof b.course==='string'?b.course:undefined,requestType:/visit/i.test(text(b.interest))?'visit':/counsel|guidance/i.test(text(b.interest))?'counselling':'enquiry',message:`${text(b.interest,100)}: ${text(b.message,900)}`,consent:b.agree==='on',contactPref:'phone',source:'contact-page'+(text(b.interest)?' | '+text(b.interest,60):''),landing:'/school/contact'},{emails:false}).catch(e=>console.warn('contact lead not created',e?.message));
  return json({ok:true});
 }
 if(action.startsWith('admin-')){
  const staff=await staffIdentity();if(!isAdminRole(staff?.role))return json({error:'Administrator access is required.'},403);
  if(action==='admin-invite'){return json(await inviteUser(db,staff,b as any,publicBaseUrl(request)))}
  if(action==='admin-bulk-invite'){return json(await bulkInvite(db,staff,b.text,publicBaseUrl(request),b.commit===true))}
  if(action==='admin-resend-invite'){return json(await resendInvite(db,staff,text(b.id,80),publicBaseUrl(request)))}
  if(action==='admin-create'){
   if(!mayCreateRole(staff!.role,text(b.role)||'learner'))return json({error:'Only a super administrator can create administrator accounts.'},403);
   const v=profileRules(b,'learner');if(!v.ok)return json({error:Object.values(v.errors)[0],fields:v.errors},400);
   const {name,email,phone,place,role,audience}=v.values;
   {const w=V.workEmail(email,role,V.staffDomains(process.env.STAFF_EMAIL_DOMAINS));if(!w.ok)return json({error:w.error,fields:{email:w.error}},400);}
   if(await db.prepare('SELECT id FROM students WHERE email=?').bind(email).first())return json({error:'An account with this email already exists.'},409);
   const password=randomToken(10),salt=randomToken(16),id=crypto.randomUUID();
   await db.prepare('INSERT INTO students(id,name,email,phone,place,password_hash,salt,role,audience,hash_iterations,created) VALUES(?,?,?,?,?,?,?,?,?,?,?)').bind(id,name,email,phone,place,await passwordHash(password,salt),salt,role,audience,passwordIterations,Date.now()).run();await auditEvent(staff,'account-create',id);return json({ok:true,password,email,id});
  }
  if(action==='admin-set-roles'){try{return json({ok:true,...await setExtraRoles(db,{id:staff.id,role:staff.role},text(b.id,80),b.roles)});}catch(e){if(e instanceof Invalid)return json({error:e.message,fields:e.fields},400);if(e instanceof Denied)return json({error:e.message},e.status);throw e;}}
  const id=text(b.id,80),target=await db.prepare('SELECT id,name,email,phone,place,role,audience,active FROM students WHERE id=?').bind(id).first<any>();if(!target)return json({error:'Account not found.'},404);
  if(staff.id===id)return json({error:'Another administrator must manage your access.'},400);
  if(!mayCreateRole(staff.role,target.role))return json({error:'Only a super administrator can manage administrator accounts.'},403);
  if(action==='admin-update'){
   try{checkVersion(b.base,target,ACCOUNT_FIELDS,'This account')}catch(e:any){return json({error:e.message,conflict:true},409)}
   if(!mayCreateRole(staff.role,text(b.role)))return json({error:'Only a super administrator can assign administrator roles.'},403);
   const v=profileRules(b,'');if(!v.ok)return json({error:Object.values(v.errors)[0],fields:v.errors},400);
   const {name,email,phone,place,role,audience}=v.values;
   {const w=V.workEmail(email,role,V.staffDomains(process.env.STAFF_EMAIL_DOMAINS));if(!w.ok)return json({error:w.error,fields:{email:w.error}},400);}
   if(await db.prepare('SELECT id FROM students WHERE email=? AND id<>?').bind(email,id).first())return json({error:'This email already belongs to another account.'},409);
   const roleChanged=role!==target.role,audienceChanged=audience!==target.audience;
   const statements=[db.prepare('UPDATE students SET name=?,email=?,phone=?,place=?,role=?,audience=?,must_change=CASE WHEN ?=1 THEN 1 ELSE must_change END,consent=CASE WHEN ?=1 THEN 0 ELSE consent END,consent_note=CASE WHEN ?=1 THEN ? ELSE consent_note END WHERE id=?').bind(name,email,phone,place,role,audience,roleChanged?1:0,audienceChanged?1:0,audienceChanged?1:0,'',id),db.prepare('DELETE FROM sessions WHERE student_id=?').bind(id)];
   if(roleChanged)statements.push(db.prepare('DELETE FROM teaching WHERE staff_id=?').bind(id),db.prepare('DELETE FROM counselling WHERE staff_id=? OR student_id=?').bind(id,id),db.prepare('UPDATE enrolments SET active=0 WHERE student_id=?').bind(id));
   await db.batch(statements);await auditEvent(staff,'account-profile-and-role-update',id,{role:{from:target.role,to:role},audience:{from:target.audience,to:audience},fields:['name','email','phone','place'].filter(k=>(target as any)[k]!==(v.values as any)[k])});return json({ok:true});
  }
  if(action==='admin-toggle'){if(typeof b.active!=='boolean')return json({error:'Say whether the account should be active or not.'},400);await db.batch([db.prepare('UPDATE students SET active=? WHERE id=?').bind(b.active===true?1:0,id),db.prepare('DELETE FROM sessions WHERE student_id=?').bind(id)]);await auditEvent(staff,'account-access-change',id,{active:{from:Number(target.active)===1,to:b.active===true}});return json({ok:true});}
  if(action==='admin-reset'){return json(await adminResetLink(db,staff,id,publicBaseUrl(request)))}
  return json({error:'Unknown operation.'},400);
 }
 const student=await currentStudent();if(!student)return json({error:'Sign in to continue.'},401);
 if(action==='password'){
  const password=typeof b.password==='string'?b.password:'';{const bad=passwordProblem(password,student.role);if(bad)return json({error:bad},400);}
  if(!student.must_change){const old=typeof b.currentPassword==='string'?b.currentPassword:'';if(!old||old.length>128||await limited('password:'+student.id,10))return json({error:'Enter your current password.'},400);const row=await db.prepare('SELECT salt,password_hash,hash_iterations FROM students WHERE id=?').bind(student.id).first<any>();if(!equalHash(await passwordHash(old,row.salt,row.hash_iterations),row.password_hash))return json({error:'Current password is incorrect.'},401);}
  const salt=randomToken(16),token=randomToken(),age=student.role==='learner'?604800:28800;
  await db.batch([db.prepare('UPDATE students SET password_hash=?,salt=?,hash_iterations=?,must_change=0 WHERE id=?').bind(await passwordHash(password,salt),salt,passwordIterations,student.id),db.prepare('DELETE FROM sessions WHERE student_id=?').bind(student.id),db.prepare('INSERT INTO sessions(hash,student_id,expires) VALUES(?,?,?)').bind(await digest(token),student.id,Date.now()+age*1000)]);return json({ok:true},200,{'Set-Cookie':cookie(token,age)});
 }
 if(student.must_change)return json({error:'Set your own password before continuing.'},403);
 if(action==='complete'){
  if(student.role!=='learner')return json({error:'Learner access is required.'},403);
  const lessonId=text(b.lessonId,80),module=await db.prepare("SELECT m.id FROM modules m JOIN enrolments e ON e.course_id=m.course_id JOIN courses c ON c.id=m.course_id WHERE m.id=? AND m.state='published' AND e.student_id=? AND e.active=1 AND c.active=1 AND e.starts+(m.week-1)*604800000<=?").bind(lessonId,student.id,Date.now()).first();
  if(!module)return json({error:'This lesson is not available to your account.'},403);
  await db.prepare('INSERT INTO progress(student_id,lesson_id,completed) VALUES(?,?,?) ON CONFLICT(student_id,lesson_id) DO NOTHING').bind(student.id,lessonId,Date.now()).run();return json({ok:true});
 }
 return json({error:'Unknown operation.'},400);
 }catch(e){if(e instanceof Denied)return json({error:e.message,...((e as any).fields?{fields:(e as any).fields}:{})},e.status);console.error('API error portal:',e instanceof Error?e.message:'unknown');return json({error:'The request could not be completed. Please try again.'},503);}}
