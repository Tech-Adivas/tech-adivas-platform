import {sameOrigin} from '@/lib/request-origin';
import {accountRole} from '@/lib/access';
import {currentStudent,database,digest,equalHash,isAdmin,staffIdentity,limited,passwordHash,randomToken,passwordIterations} from '@/lib/security';
import {networkKey} from '@/lib/platform';
import {auditEvent} from '@/lib/lms';
import {validPhone} from '@/lib/contact-validation';
export const dynamic='force-dynamic';
const cookie=(token:string,age=604800)=>`adivas_session=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${age}`;
function json(data:unknown,status=200,headers:Record<string,string>={}){return Response.json(data,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff',...headers}});}
const text=(value:unknown,max=500)=>typeof value==='string'?value.trim().slice(0,max):'';
const validEmail=(value:string)=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)&&value.length<=200;
export async function GET(request:Request){try{
 if(process.env.APP_SURFACE==='engineering')return json({error:'Not found.'},404);
 const op=new URL(request.url).searchParams.get('op');
 if(op==='questions')return json({error:'Use the assigned assessment in the learning portal.'},410);
 if(op==='admin'){if(!await isAdmin())return json({error:'Administrator access is required.'},403);const db=database();const [students,enquiries,attempts]=await Promise.all([db.prepare('SELECT id,name,email,phone,place,role,audience,active,created FROM students ORDER BY created DESC LIMIT 500').all(),db.prepare("SELECT * FROM enquiries WHERE interest LIKE 'ADIVAS:%' ORDER BY created DESC LIMIT 200").all(),db.prepare('SELECT a.week,a.score,a.total,a.created,s.name,s.email FROM attempts a JOIN students s ON s.id=a.student_id ORDER BY a.created DESC LIMIT 200').all()]);return json({students:students.results,enquiries:enquiries.results,attempts:attempts.results});}
 const student=await currentStudent();if(!student)return json({student:null,admin:await isAdmin(),completed:[],attempts:[]});
 // Legacy clients also receive receipts only. No learner result fields are returned.
 const completed=(await database().prepare('SELECT lesson_id FROM progress WHERE student_id=?').bind(student.id).all<{lesson_id:string}>()).results.map(x=>x.lesson_id);
 const attempts=(await database().prepare('SELECT id,week,created FROM attempts WHERE student_id=? ORDER BY created DESC').bind(student.id).all()).results;
 return json({student,completed,attempts,admin:await isAdmin()});
 }catch{return json({error:'The portal is temporarily unavailable.'},503);}}
export async function POST(request:Request){try{
 if(!sameOrigin(request))return json({error:'Request origin is not allowed.'},403);
 if(!request.headers.get('content-type')?.includes('application/json'))return json({error:'Use a JSON request.'},415);
 const raw=await request.text();if(raw.length>8192)return json({error:'The request is too large.'},413);let b:any;try{b=JSON.parse(raw);}catch{return json({error:'Invalid request.'},400);}if(!b||typeof b!=='object'||Array.isArray(b))return json({error:'Invalid request.'},400);
 const action=text(b.action,30),db=database(),ip=networkKey(request);
 const engineering=process.env.APP_SURFACE==='engineering';
 if(process.env.APP_SURFACE==='education'&&action==='enquiry'&&b.education!==true)return json({error:'Not found.'},404);
 if(engineering&&(!['enquiry','login','logout','password'].includes(action)||action==='enquiry'&&b.education))return json({error:'Not found.'},404);
 if(action==='quiz')return json({error:'Use the assigned assessment. Reports are private to authorised staff.'},410);
 if(action==='login'){
  const email=text(b.email,200).toLowerCase(),password=typeof b.password==='string'?b.password:'';
  if(!validEmail(email)||password.length>128||!password)return json({error:'Enter your email and password.'},400);
  if(await limited('login-ip:'+ip,['anonymous','gateway'].includes(ip)?300:30)||await limited('login:'+email,10))return json({error:'Too many attempts. Try again in 15 minutes.'},429);
  const row=await db.prepare('SELECT * FROM students WHERE email=?').bind(email).first<any>();const hash=await passwordHash(password,row?.salt||'adivas-unknown-user-salt',row?.hash_iterations||passwordIterations);
  if(!row||!row.active||!equalHash(hash,row.password_hash)||engineering&&row.role!=='admin')return json({error:'Email or password is incorrect. Contact the '+(engineering?'company owner':'institute')+' if you need access.'},401);
  const token=randomToken(),age=row.role==='learner'?604800:28800;
  await db.batch([db.prepare('DELETE FROM sessions WHERE expires<?').bind(Date.now()),db.prepare('INSERT INTO sessions(hash,student_id,expires) VALUES(?,?,?)').bind(await digest(token),row.id,Date.now()+age*1000)]);
  return json({ok:true},200,{'Set-Cookie':cookie(token,age)});
 }
 if(action==='logout'){const token=request.headers.get('cookie')?.match(/(?:^|;\s*)adivas_session=([^;]+)/)?.[1];if(token)await db.prepare('DELETE FROM sessions WHERE hash=?').bind(await digest(token)).run();return json({ok:true},200,{'Set-Cookie':cookie('',0)});}
 if(action==='enquiry'){
  if(text(b.website))return json({ok:true});if(await limited('enquiry:'+(process.env.APP_SURFACE||'sites')+':'+ip,ip==='gateway'?100:5,3600000))return json({error:'Please try again later or contact us by email.'},429);
  const name=text(b.name,100),email=text(b.email,200).toLowerCase(),phone=text(b.phone,30),interest=text(b.interest,100),message=text(b.message,2000);
  if(b.consent!==true)return json({error:'Confirm that we may contact you about this enquiry.'},400);
  if(!name||!validEmail(email)||!message||!interest||!validPhone(phone))return json({error:'Add a name, valid email, a phone number with 7 to 15 digits and a short message.'},400);
  await db.prepare('INSERT INTO enquiries(id,name,email,phone,interest,message,created) VALUES(?,?,?,?,?,?,?)').bind(crypto.randomUUID(),name,email,phone,(b.education?'ADIVAS: ':'Engineering: ')+interest,message,Date.now()).run();return json({ok:true});
 }
 if(action.startsWith('admin-')){
  const staff=await staffIdentity();if(staff?.role!=='admin')return json({error:'Administrator access is required.'},403);
  if(action==='admin-create'){
   const name=text(b.name,100),email=text(b.email,200).toLowerCase(),phone=text(b.phone,30),place=text(b.place,100),role=accountRole(b)||(b.accessRole===undefined&&b.role===undefined?'learner':''),audience=text(b.audience)||'college';
   if(!name||!validEmail(email)||!place||!validPhone(phone)||!['admin','trainer','counsellor','learner'].includes(role)||!['school','college','professional'].includes(audience))return json({error:'Add valid details and choose an account role.'},400);
   if(await db.prepare('SELECT id FROM students WHERE email=?').bind(email).first())return json({error:'An account with this email already exists.'},409);
   const password=randomToken(10),salt=randomToken(16),id=crypto.randomUUID();
   await db.prepare('INSERT INTO students(id,name,email,phone,place,password_hash,salt,role,audience,hash_iterations,created) VALUES(?,?,?,?,?,?,?,?,?,?,?)').bind(id,name,email,phone,place,await passwordHash(password,salt),salt,role,audience,passwordIterations,Date.now()).run();await auditEvent(staff,'account-create',id);return json({ok:true,password,email,id});
  }
  const id=text(b.id,80),target=await db.prepare('SELECT id,role,audience FROM students WHERE id=?').bind(id).first<any>();if(!target)return json({error:'Account not found.'},404);
  if(staff.id===id)return json({error:'Another administrator must manage your access.'},400);
  if(action==='admin-update'){
   const name=text(b.name,100),email=text(b.email,200).toLowerCase(),phone=text(b.phone,30),place=text(b.place,100),role=accountRole(b),audience=text(b.audience);
   if(!name||!validEmail(email)||!place||!validPhone(phone)||!['admin','trainer','counsellor','learner'].includes(role)||!['school','college','professional'].includes(audience))return json({error:'Add valid profile details, a role and a learner pathway.'},400);
   if(await db.prepare('SELECT id FROM students WHERE email=? AND id<>?').bind(email,id).first())return json({error:'This email already belongs to another account.'},409);
   const roleChanged=role!==target.role,audienceChanged=audience!==target.audience;
   const statements=[db.prepare('UPDATE students SET name=?,email=?,phone=?,place=?,role=?,audience=?,must_change=CASE WHEN ?=1 THEN 1 ELSE must_change END,consent=CASE WHEN ?=1 THEN 0 ELSE consent END,consent_note=CASE WHEN ?=1 THEN ? ELSE consent_note END WHERE id=?').bind(name,email,phone,place,role,audience,roleChanged?1:0,audienceChanged?1:0,audienceChanged?1:0,'',id),db.prepare('DELETE FROM sessions WHERE student_id=?').bind(id)];
   if(roleChanged)statements.push(db.prepare('DELETE FROM teaching WHERE staff_id=?').bind(id),db.prepare('DELETE FROM counselling WHERE staff_id=? OR student_id=?').bind(id,id),db.prepare('UPDATE enrolments SET active=0 WHERE student_id=?').bind(id));
   await db.batch(statements);await auditEvent(staff,'account-profile-and-role-update',id);return json({ok:true});
  }
  if(action==='admin-toggle'){await db.batch([db.prepare('UPDATE students SET active=? WHERE id=?').bind(b.active===true?1:0,id),db.prepare('DELETE FROM sessions WHERE student_id=?').bind(id)]);await auditEvent(staff,'account-access-change',id);return json({ok:true});}
  if(action==='admin-reset'){const password=randomToken(10),salt=randomToken(16);await db.batch([db.prepare('UPDATE students SET password_hash=?,salt=?,hash_iterations=?,must_change=1 WHERE id=?').bind(await passwordHash(password,salt),salt,passwordIterations,id),db.prepare('DELETE FROM sessions WHERE student_id=?').bind(id)]);await auditEvent(staff,'account-password-reset',id);return json({ok:true,password});}
  return json({error:'Unknown operation.'},400);
 }
 const student=await currentStudent();if(!student)return json({error:'Sign in to continue.'},401);
 if(engineering&&student.role!=='admin')return json({error:'Business administrator access is required.'},403);
 if(action==='password'){
  const password=typeof b.password==='string'?b.password:'';if(password.length<12||password.length>128)return json({error:'Use a password between 12 and 128 characters.'},400);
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
 }catch{return json({error:'The request could not be completed. Please try again.'},503);}}
