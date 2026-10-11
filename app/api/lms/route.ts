import {sameOrigin} from '@/lib/request-origin';
import {database,currentStudent,staffIdentity,limited} from '@/lib/security';
import {catalogue} from '@/lib/catalogue';
import {courseFees} from '@/lib/course-fees.server';
import {careerDefinition,weeklyDefinition,publicDefinition,validDefinition,validateAnswers,createReport} from '@/lib/lms-bank';
import {allLessons} from '@/lib/curriculum';
import {auditEvent,teaches,canReport,learnerAssessment,parseDefinition,type Assessment} from '@/lib/lms';
export const dynamic='force-dynamic';
const str=(x:unknown,max=100)=>typeof x==='string'?x.trim().slice(0,max):'';
const json=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
export async function GET(request:Request){try{
 if(process.env.APP_SURFACE==='engineering')return json({error:'Not found.'},404);
 const url=new URL(request.url),op=url.searchParams.get('op'),id=url.searchParams.get('id')||'',db=database();
 if(op==='fees'){
  const staff=await staffIdentity();if(staff?.role!=='admin')return json({error:'Admin access is required.'},403);
  const saved=(await db.prepare('SELECT id,fee FROM courses').all<{id:string;fee:number}>()).results;
  const amounts=new Map(saved.map(c=>[c.id,c.fee]));
  await auditEvent(staff,'course-prices-read','catalogue');
  return json({courses:catalogue.map(c=>({id:c.id,title:c.title,category:c.category,fee:amounts.get(c.id)??courseFees[c.id]})),currency:'INR',basis:'Recommended full-course amounts from the TCPS catalogue. Confirm any changes with the institute.'});
 }
 if(op==='staff'||op==='definition'||op==='report'){
  const staff=await staffIdentity();if(!staff)return json({error:'Staff access is required.'},403);
  if(op==='definition'){const a=await db.prepare('SELECT * FROM assessments WHERE id=?').bind(id).first<Assessment>();if(!a||!(staff.role==='admin'||a.kind==='weekly'&&await teaches(staff,a.course_id)))return json({error:'This assessment is outside your assignment.'},403);return json({assessment:{...a,definition:parseDefinition(a)}});}
  if(op==='report'){const row=await db.prepare('SELECT x.*,a.kind,a.course_id,a.title,s.name,s.email,s.audience FROM submissions x JOIN assessments a ON a.id=x.assessment_id JOIN students s ON s.id=x.student_id WHERE x.id=?').bind(id).first<any>();if(!row||!await canReport(staff,row,row.student_id))return json({error:'Report access is not permitted.'},403);await auditEvent(staff,'report-read',id);return json({submission:{...row,answers:JSON.parse(row.answers),snapshot:JSON.parse(row.snapshot),report:JSON.parse(row.report)}});}
  let courses:any[],accounts:any[],assessments:any[],reports:any[];
  if(staff.role==='admin'){
   courses=(await db.prepare('SELECT * FROM courses ORDER BY category,title').all()).results;
   accounts=(await db.prepare('SELECT id,name,email,phone,place,role,audience,consent,consent_note,active,created FROM students ORDER BY created DESC LIMIT 500').all()).results;
   assessments=(await db.prepare('SELECT id,course_id,kind,audience,week,title,state,version,opens,closes FROM assessments ORDER BY course_id,week').all()).results;
   reports=(await db.prepare('SELECT x.id,x.created,x.reviewed_at,a.title,a.kind,a.course_id,s.name FROM submissions x JOIN assessments a ON a.id=x.assessment_id JOIN students s ON s.id=x.student_id ORDER BY x.created DESC LIMIT 200').all()).results;
  }else if(staff.role==='trainer'){
   courses=(await db.prepare('SELECT c.id,c.title,c.category,c.summary,c.duration,c.weeks,c.active FROM courses c JOIN teaching t ON t.course_id=c.id WHERE t.staff_id=? ORDER BY c.title').bind(staff.id).all()).results;
   accounts=(await db.prepare("SELECT DISTINCT s.id,s.name,s.email,s.audience FROM students s JOIN enrolments e ON e.student_id=s.id JOIN teaching t ON t.course_id=e.course_id WHERE t.staff_id=? AND e.active=1 AND s.role='learner'").bind(staff.id).all()).results;
   assessments=(await db.prepare("SELECT a.id,a.course_id,a.kind,a.audience,a.week,a.title,a.state,a.version,a.opens,a.closes FROM assessments a JOIN teaching t ON t.course_id=a.course_id WHERE t.staff_id=? AND a.kind='weekly' ORDER BY a.course_id,a.week").bind(staff.id).all()).results;
   reports=(await db.prepare("SELECT x.id,x.created,x.reviewed_at,a.title,a.kind,a.course_id,s.name FROM submissions x JOIN assessments a ON a.id=x.assessment_id JOIN teaching t ON t.course_id=a.course_id JOIN students s ON s.id=x.student_id WHERE t.staff_id=? AND a.kind='weekly' ORDER BY x.created DESC LIMIT 200").bind(staff.id).all()).results;
  }else{
   courses=[];assessments=[];
   accounts=(await db.prepare('SELECT s.id,s.name,s.email,s.audience FROM students s JOIN counselling c ON c.student_id=s.id WHERE c.staff_id=?').bind(staff.id).all()).results;
   reports=(await db.prepare("SELECT x.id,x.created,x.reviewed_at,a.title,a.kind,a.course_id,s.name FROM submissions x JOIN assessments a ON a.id=x.assessment_id JOIN students s ON s.id=x.student_id JOIN counselling c ON c.student_id=s.id WHERE c.staff_id=? AND a.kind='career' ORDER BY x.created DESC LIMIT 200").bind(staff.id).all()).results;
  }
  const enrolments=staff.role==='admin'?(await db.prepare('SELECT * FROM enrolments').all()).results:[];
  const teaching=staff.role==='admin'?(await db.prepare('SELECT * FROM teaching').all()).results:[];
  const counselling=staff.role==='admin'?(await db.prepare('SELECT * FROM counselling').all()).results:[];
  const audit=staff.role==='admin'?(await db.prepare('SELECT actor,role,action,resource,created FROM audit ORDER BY created DESC LIMIT 100').all()).results:[];
  const enquiries=staff.role==='admin'?(await db.prepare("SELECT * FROM enquiries WHERE interest LIKE 'ADIVAS:%' ORDER BY created DESC LIMIT 100").all()).results:[];
  const modules=staff.role==='admin'?(await db.prepare('SELECT * FROM modules ORDER BY course_id,week').all()).results:staff.role==='trainer'?(await db.prepare('SELECT m.* FROM modules m JOIN teaching t ON t.course_id=m.course_id WHERE t.staff_id=? ORDER BY m.course_id,m.week').bind(staff.id).all()).results:[];
  return json({staff,courses,accounts,assessments,reports,enrolments,teaching,counselling,audit,enquiries,modules});
 }
 const user=await currentStudent();if(!user)return json({user:null},401);if(user.must_change)return json({user,courses:[],assessments:[],receipts:[],completed:[]});
 if(user.role!=='learner')return json({user,staff:true,courses:[],assessments:[],receipts:[],completed:[]});
 if(op==='assessment'){
  const a=await learnerAssessment(user,id);if(!a)return json({error:'This assessment is not available for your account or schedule.'},403);
  const receipt=await db.prepare('SELECT id,created FROM submissions WHERE student_id=? AND assessment_id=?').bind(user.id,id).first();if(receipt)return json({receipt});
  const draft=await db.prepare('SELECT answers,updated FROM drafts WHERE student_id=? AND assessment_id=? AND version=?').bind(user.id,id,a.version).first<{answers:string;updated:number}>();
  return json({assessment:{id:a.id,title:a.title,kind:a.kind,week:a.week,version:a.version,...publicDefinition(parseDefinition(a))},draft:draft?{answers:JSON.parse(draft.answers),updated:draft.updated}:null});
 }
 if(op==='modules'){
  const e=await db.prepare('SELECT e.starts FROM enrolments e JOIN courses c ON c.id=e.course_id WHERE e.student_id=? AND e.course_id=? AND e.active=1 AND c.active=1').bind(user.id,id).first<{starts:number}>();if(!e)return json({error:'Course access is not permitted.'},403);
  const week=Math.floor((Date.now()-e.starts)/604800000)+1;
  return json({modules:(await db.prepare("SELECT id,week,title,content,activity FROM modules WHERE course_id=? AND state='published' AND week<=? ORDER BY week,id").bind(id,week).all()).results});
 }
 const courses=(await db.prepare('SELECT c.id,c.title,c.category,c.summary,c.duration,c.weeks,c.active,e.starts FROM courses c JOIN enrolments e ON e.course_id=c.id WHERE e.student_id=? AND e.active=1 AND c.active=1 ORDER BY c.title').bind(user.id).all()).results;
 const rows=(await db.prepare("SELECT a.id,a.title,a.kind,a.week,a.course_id,a.version,a.opens,a.closes,e.starts FROM assessments a LEFT JOIN enrolments e ON e.course_id=a.course_id AND e.student_id=? AND e.active=1 LEFT JOIN courses c ON c.id=a.course_id WHERE a.state='published' AND ((a.kind='career' AND a.audience=?) OR (a.kind='weekly' AND e.student_id IS NOT NULL AND c.active=1)) ORDER BY a.kind,a.course_id,a.week").bind(user.id,user.audience).all<any>()).results;
 const now=Date.now(),assessments=rows.map(a=>{const availabilityReason=a.opens&&a.opens>now?'not-open':a.closes&&a.closes<now?'closed':a.kind==='career'&&user.audience==='school'&&!user.consent?'consent':a.kind==='weekly'&&now<a.starts+(a.week-1)*604800000?'week-start':null;return {...a,available:!availabilityReason,availabilityReason}});
 const receipts=(await db.prepare('SELECT x.id,x.assessment_id,x.created,a.title,a.kind FROM submissions x JOIN assessments a ON a.id=x.assessment_id WHERE x.student_id=? ORDER BY x.created DESC').bind(user.id).all()).results;
 const completed=(await db.prepare('SELECT lesson_id FROM progress WHERE student_id=?').bind(user.id).all<{lesson_id:string}>()).results.map(x=>x.lesson_id);
 return json({user,courses,assessments,receipts,completed});
 }catch{return json({error:'The learning service is temporarily unavailable.'},503);}}
export async function POST(request:Request){try{
 if(process.env.APP_SURFACE==='engineering')return json({error:'Not found.'},404);
 if(!sameOrigin(request))return json({error:'Request origin is not allowed.'},403);
 if(!request.headers.get('content-type')?.includes('application/json'))return json({error:'Use a JSON request.'},415);
 const raw=await request.text();if(raw.length>100000)return json({error:'The request is too large.'},413);let b:any;try{b=JSON.parse(raw);}catch{return json({error:'Invalid request.'},400);}if(!b||typeof b!=='object'||Array.isArray(b))return json({error:'Invalid request.'},400);
 const action=str(b.action),id=str(b.id),db=database();
 if(action==='draft'||action==='submit'){
  const user=await currentStudent();if(!user)return json({error:'Sign in to continue.'},401);
  if(await limited('lms:'+user.id,180,3600000))return json({error:'Too many requests. Please try again later.'},429);
  const a=await learnerAssessment(user,id);if(!a)return json({error:'This assessment is unavailable.'},403);
  const receipt=await db.prepare('SELECT id,created FROM submissions WHERE student_id=? AND assessment_id=?').bind(user.id,id).first();if(receipt)return action==='submit'?json({receipt}):json({error:'This assessment has already been submitted.'},409);
  if(b.version!==a.version)return json({error:'The assessment changed. Open it again.'},409);
  let answers;try{answers=validateAnswers(parseDefinition(a),b.answers,action==='submit');}catch(e){return json({error:(e as Error).message},400);}
  if(action==='draft'){
   await db.prepare('INSERT INTO drafts(student_id,assessment_id,answers,version,updated) SELECT ?,?,?,?,? WHERE NOT EXISTS (SELECT 1 FROM submissions WHERE student_id=? AND assessment_id=?) ON CONFLICT(student_id,assessment_id) DO UPDATE SET answers=excluded.answers,version=excluded.version,updated=excluded.updated WHERE NOT EXISTS (SELECT 1 FROM submissions WHERE student_id=? AND assessment_id=?)').bind(user.id,id,JSON.stringify(answers),a.version,Date.now(),user.id,id,user.id,id).run();return json({saved:true});
  }
  await db.batch([db.prepare('INSERT INTO submissions(id,student_id,assessment_id,answers,snapshot,report,created) VALUES(?,?,?,?,?,?,?) ON CONFLICT(student_id,assessment_id) DO NOTHING').bind(crypto.randomUUID(),user.id,id,JSON.stringify(answers),a.definition,JSON.stringify(createReport(parseDefinition(a),answers,a.kind)),Date.now()),db.prepare('DELETE FROM drafts WHERE student_id=? AND assessment_id=?').bind(user.id,id)]);
  // Only this projection may reach learners. Answer keys and reports stay in staff endpoints.
  return json({receipt:await db.prepare('SELECT id,created FROM submissions WHERE student_id=? AND assessment_id=?').bind(user.id,id).first()});
 }
 const staff=await staffIdentity();if(!staff)return json({error:'Staff access is required.'},403);
 if(action==='review'){
  const row=await db.prepare('SELECT x.student_id,a.kind,a.course_id FROM submissions x JOIN assessments a ON a.id=x.assessment_id WHERE x.id=?').bind(id).first<any>();if(!row||!await canReport(staff,row,row.student_id))return json({error:'Report access is not permitted.'},403);
  const note=str(b.note,4000),score=row.kind==='weekly'?Number(b.score):null;if(!note||score!==null&&(!Number.isInteger(score)||score<0||score>10))return json({error:'Add review notes and a practical score from 0 to 10.'},400);
  await db.prepare('UPDATE submissions SET review=?,review_score=?,reviewed_by=?,reviewed_at=? WHERE id=?').bind(note,score,staff.id,Date.now(),id).run();await auditEvent(staff,'report-review',id);return json({ok:true});
 }
 if(action==='clone-definition'){
  const a=await db.prepare('SELECT * FROM assessments WHERE id=?').bind(id).first<Assessment>();if(!a||!(staff.role==='admin'||a.kind==='weekly'&&await teaches(staff,a.course_id)))return json({error:'This assessment is outside your assignment.'},403);
  const revised=crypto.randomUUID();await db.prepare('INSERT INTO assessments(id,course_id,kind,audience,week,title,definition,created) VALUES(?,?,?,?,?,?,?,?)').bind(revised,a.course_id,a.kind,a.audience,a.week,a.title+' · Revised draft',a.definition,Date.now()).run();await auditEvent(staff,'assessment-revised-draft',revised);return json({ok:true,id:revised});
 }
 if(action==='save-definition'||action==='state'){
  const a=await db.prepare('SELECT * FROM assessments WHERE id=?').bind(id).first<Assessment>();if(!a||!(staff.role==='admin'||a.kind==='weekly'&&await teaches(staff,a.course_id)))return json({error:'This assessment is outside your assignment.'},403);
  if(action==='state'){
   if(staff.role!=='admin')return json({error:'Only administrators may publish or archive.'},403);
   const state=str(b.state);if(!['published','archived'].includes(state)||a.state==='archived')return json({error:'Invalid publication state.'},400);
   if(state==='published'&&(a.state!=='draft'||b.reviewed!==true||!validDefinition(parseDefinition(a))))return json({error:'Review the question paper before publishing.'},400);
   const opens=Number(b.opens)||0,closes=Number(b.closes)||0;if(!Number.isSafeInteger(opens)||!Number.isSafeInteger(closes)||opens<0||closes<0||closes&&closes<=opens)return json({error:'Choose a valid release and closing schedule.'},400);
   const result=await db.prepare('UPDATE assessments SET state=?,opens=?,closes=?,version=version+1 WHERE id=? AND version=?').bind(state,opens,closes,id,b.version).run();if(!result.meta.changes)return json({error:'Another staff member changed this paper. Reload it.'},409);
  }else{
   if(a.state!=='draft'||!validDefinition(b.definition))return json({error:'Only a valid draft can be edited. Published question papers are immutable.'},400);
   const result=await db.prepare("UPDATE assessments SET definition=?,title=?,version=version+1 WHERE id=? AND version=? AND state='draft'").bind(JSON.stringify(b.definition),str(b.title,180)||a.title,id,b.version).run();if(!result.meta.changes)return json({error:'Another staff member changed this paper. Reload it.'},409);
  }
  await auditEvent(staff,action,id);return json({ok:true});
 }
 if(action==='module-save'){
  const course=str(b.course),week=Number(b.week),title=str(b.title,180),content=str(b.content,20000),activity=str(b.activity,4000),state=b.state==='published'?'published':'draft';
  if(!await teaches(staff,course))return json({error:'Course access is not permitted.'},403);if(state==='published'&&staff.role!=='admin')return json({error:'Administrator review is required to publish lessons.'},403);
  const c=await db.prepare('SELECT weeks FROM courses WHERE id=?').bind(course).first<{weeks:number}>();if(!c||!Number.isInteger(week)||week<1||week>c.weeks||!title||!content||!activity)return json({error:'Add a valid course week, title, lesson and activity.'},400);
  const old=id?await db.prepare('SELECT course_id,state FROM modules WHERE id=?').bind(id).first<any>():null;if(id&&(!old||old.course_id!==course)||old?.state==='published'&&staff.role!=='admin')return json({error:'Lesson access is not permitted.'},403);
  const moduleId=id||crypto.randomUUID();await db.prepare('INSERT INTO modules(id,course_id,week,title,content,activity,state) VALUES(?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET week=excluded.week,title=excluded.title,content=excluded.content,activity=excluded.activity,state=excluded.state').bind(moduleId,course,week,title,content,activity,state).run();await auditEvent(staff,'module-save',moduleId);return json({ok:true,id:moduleId});
 }
 if(staff.role!=='admin')return json({error:'Administrator access is required.'},403);
 if(action==='seed-catalogue'){
  const statements=catalogue.map(c=>db.prepare('INSERT INTO courses(id,title,category,summary,duration,fee,weeks) VALUES(?,?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING').bind(c.id,c.title,c.category,c.summary,c.duration,courseFees[c.id],c.weeks));
  for(const audience of ['school','college','professional'])statements.push(db.prepare('INSERT INTO assessments(id,course_id,kind,audience,week,title,definition,created) VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING').bind('career-'+audience,'','career',audience,0,'Career exploration · '+audience,JSON.stringify(careerDefinition(audience)),Date.now()));
  await db.batch(statements);await auditEvent(staff,'catalogue-initialise','55-courses');return json({ok:true,courses:catalogue.length});
 }
 if(action==='seed-course'){
  const c=catalogue.find(c=>c.id===id);if(!c||!await db.prepare('SELECT id FROM courses WHERE id=?').bind(id).first())return json({error:'Initialise the catalogue first.'},400);
  const statements=Array.from({length:c.weeks},(_,i)=>db.prepare('INSERT INTO assessments(id,course_id,kind,week,title,definition,created) VALUES(?,?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING').bind(c.id+'-week-'+(i+1),c.id,'weekly',i+1,c.title+' · Week '+(i+1),JSON.stringify(weeklyDefinition(c,i+1)),Date.now()));
  if(c.id==='computer-basics')for(const l of allLessons)statements.push(db.prepare('INSERT INTO modules(id,course_id,week,title,content,activity) VALUES(?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING').bind('computer-basics-'+l.id,c.id,Number(l.id.split('-')[0]),l.title,[l.intro,...l.sections.map(s=>s.title+'\n'+s.text)].join('\n\n'),l.activity));
  await db.batch(statements);await auditEvent(staff,'course-checkpoints-initialise',id);return json({ok:true,count:c.weeks});
 }
 if(action==='assign'){
  const kind=str(b.kind),target=str(b.target),enabled=b.enabled!==false;
  const account=await db.prepare('SELECT role,audience FROM students WHERE id=?').bind(id).first<any>();if(!account)return json({error:'Account not found.'},404);
  if(kind==='enrol'||kind==='trainer'){
   if(account.role!==(kind==='enrol'?'learner':'trainer')||!await db.prepare('SELECT id FROM courses WHERE id=?').bind(target).first())return json({error:'The role and course assignment do not match.'},400);
   if(kind==='enrol'){const starts=Number(b.starts);if(!Number.isSafeInteger(starts)||starts<0)return json({error:'Choose a valid course start date.'},400);await db.prepare('INSERT INTO enrolments(student_id,course_id,starts,active) VALUES(?,?,?,?) ON CONFLICT(student_id,course_id) DO UPDATE SET starts=excluded.starts,active=excluded.active').bind(id,target,starts,enabled?1:0).run();}
   else if(enabled)await db.prepare('INSERT INTO teaching(staff_id,course_id) VALUES(?,?) ON CONFLICT(staff_id,course_id) DO NOTHING').bind(id,target).run();else await db.prepare('DELETE FROM teaching WHERE staff_id=? AND course_id=?').bind(id,target).run();
  }else if(kind==='counsellor'){
   const learner=await db.prepare('SELECT role FROM students WHERE id=?').bind(target).first<any>();if(account.role!=='counsellor'||learner?.role!=='learner')return json({error:'Choose a counsellor and learner.'},400);
   if(enabled)await db.prepare('INSERT INTO counselling(staff_id,student_id) VALUES(?,?) ON CONFLICT(staff_id,student_id) DO NOTHING').bind(id,target).run();else await db.prepare('DELETE FROM counselling WHERE staff_id=? AND student_id=?').bind(id,target).run();
  }else return json({error:'Unknown assignment type.'},400);
  await auditEvent(staff,'assignment-'+kind,id+':'+target);return json({ok:true});
 }
 if(action==='consent'){
  const note=str(b.note,500);if(b.enabled===true&&!note)return json({error:'Record the consent reference and date.'},400);
  await db.prepare("UPDATE students SET consent=?,consent_note=? WHERE id=? AND role='learner'").bind(b.enabled===true?1:0,note,id).run();await auditEvent(staff,'consent-update',id);return json({ok:true});
 }
 return json({error:'Unknown operation.'},400);
 }catch{return json({error:'The request could not be completed. Please try again.'},503);}}
