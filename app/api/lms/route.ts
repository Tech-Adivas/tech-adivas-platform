import {logFailure} from '@/app/api/_http';
import {isAdminRole} from '@tech-adivas-tass/platform-kit/lib/rbac';
import {database,currentStudent,staffIdentity,limited} from '@tech-adivas-tass/platform-kit/lib/security';
import {getContent} from '@/lib/content-store';
import {weeklySyllabusIssue} from '@/lib/weekly-papers';
import {catalogue} from '@/lib/catalogue';
import {initialFees} from '@/lib/course-fees.seed';
import {sameOrigin} from '@tech-adivas-tass/platform-kit/lib/origin';
import {careerDefinition,weeklyDefinition,publicDefinition,validDefinition,validateAnswers,createReport} from '@/lib/lms-bank';
import {allLessons} from '@/lib/curriculum';
import {auditEvent,teaches,canReport,learnerAssessment,parseDefinition,type Assessment} from '@/lib/lms';
import * as V from '@tech-adivas-tass/platform-kit/lib/validate';
import {staffDomains} from '@tech-adivas-tass/platform-kit/lib/validate';
import {cleanStrings} from '@/lib/safe-input';
import {dbProblem} from '../_http';
export const dynamic='force-dynamic';
const str=(x:unknown,max=100)=>typeof x==='string'?x.trim().slice(0,max):'';
const bad=(message:string)=>Response.json({error:message},{status:400,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
const json=(data:unknown,status=200)=>(logFailure(status,data),Response.json(data,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}}));
export async function GET(request:Request){try{
 const url=new URL(request.url),op=url.searchParams.get('op'),id=url.searchParams.get('id')||'',db=database();
 if(op==='staff'||op==='definition'||op==='report'){
  const staff=await staffIdentity();if(!staff)return json({error:'Staff access is required.'},403);
  if(op==='definition'){const a=await db.prepare('SELECT * FROM assessments WHERE id=?').bind(id).first<Assessment>();if(!a||!(isAdminRole(staff.role)||a.kind==='weekly'&&await teaches(staff,a.course_id)))return json({error:'This assessment is outside your assignment.'},403);return json({assessment:{...a,definition:parseDefinition(a)}});}
  if(op==='report'){const row=await db.prepare('SELECT x.*,a.kind,a.course_id,a.title,s.name,s.email,s.audience FROM submissions x JOIN assessments a ON a.id=x.assessment_id JOIN students s ON s.id=x.student_id WHERE x.id=?').bind(id).first<any>();if(!row||!await canReport(staff,row,row.student_id))return json({error:'Report access is not permitted.'},403);await auditEvent(staff,'report-read',id);return json({submission:{...row,answers:JSON.parse(row.answers),snapshot:JSON.parse(row.snapshot),report:JSON.parse(row.report)}});}
  let courses:any[],accounts:any[],assessments:any[],reports:any[];
  if(isAdminRole(staff.role)){
   courses=(await db.prepare('SELECT id,title,category,summary,duration,weeks,active FROM courses ORDER BY category,title').all()).results;
   accounts=(await db.prepare('SELECT id,name,email,phone,place,role,audience,consent,consent_note,active,created,invited_at,activated_at FROM students ORDER BY created DESC LIMIT 500').all()).results;
   if(staff.role==='super_admin'){const extra=(await db.prepare('SELECT user_id,role FROM user_roles').all<{user_id:string;role:string}>()).results;accounts=accounts.map((a:any)=>({...a,extraRoles:extra.filter(x=>x.user_id===a.id).map(x=>x.role)}));}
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
  const enrolments=isAdminRole(staff.role)?(await db.prepare('SELECT * FROM enrolments').all()).results:[];
  const teaching=isAdminRole(staff.role)?(await db.prepare('SELECT * FROM teaching').all()).results:[];
  const counselling=isAdminRole(staff.role)?(await db.prepare('SELECT * FROM counselling').all()).results:[];
  const audit=isAdminRole(staff.role)?(await db.prepare('SELECT actor,role,action,resource,created,detail FROM audit ORDER BY seq DESC LIMIT 100').all()).results:[];
  const enquiries=isAdminRole(staff.role)?(await db.prepare("SELECT * FROM enquiries WHERE interest LIKE 'ADIVAS:%' ORDER BY created DESC LIMIT 100").all()).results:[];
  const modules=isAdminRole(staff.role)?(await db.prepare('SELECT * FROM modules ORDER BY course_id,week').all()).results:staff.role==='trainer'?(await db.prepare('SELECT m.* FROM modules m JOIN teaching t ON t.course_id=m.course_id WHERE t.staff_id=? ORDER BY m.course_id,m.week').bind(staff.id).all()).results:[];
  return json({staff,courses,accounts,assessments,reports,enrolments,teaching,counselling,audit,enquiries,modules,staffDomains:staffDomains(process.env.STAFF_EMAIL_DOMAINS)});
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
 const now=Date.now(),assessments=rows.map(a=>({...a,available:!(a.opens&&a.opens>now||a.closes&&a.closes<now)&& (a.kind==='career'?(user.audience!=='school'||!!user.consent):now>=a.starts+(a.week-1)*604800000)}));
 const receipts=(await db.prepare(`SELECT x.id,x.assessment_id,x.created,a.title,a.kind,CASE WHEN a.kind='weekly' AND x.reviewed_at IS NOT NULL THEN x.review_score END AS review_score,CASE WHEN a.kind='weekly' AND x.reviewed_at IS NOT NULL THEN x.review ELSE NULL END AS feedback FROM submissions x JOIN assessments a ON a.id=x.assessment_id WHERE x.student_id=? ORDER BY x.created DESC`).bind(user.id).all()).results;
 const completed=(await db.prepare('SELECT lesson_id FROM progress WHERE student_id=?').bind(user.id).all<{lesson_id:string}>()).results.map(x=>x.lesson_id);
 return json({user,courses,assessments,receipts,completed});
 }catch(e){console.error('API error lms:',e instanceof Error?e.message:'unknown');return json({error:'The learning service is temporarily unavailable.'},503);}}
export async function POST(request:Request){try{
 if(!sameOrigin(request))return json({error:'Request origin is not allowed.'},403);
 if(!request.headers.get('content-type')?.includes('application/json'))return json({error:'Use a JSON request.'},415);
 const raw=await request.text();if(raw.length>100000)return json({error:'The request is too large.'},413);let b:any;try{b=JSON.parse(raw);}catch(e){console.error('API error lms:',e instanceof Error?e.message:'unknown');return json({error:'Invalid request.'},400);}if(!b||typeof b!=='object'||Array.isArray(b))return json({error:'Invalid request.'},400);if(!cleanStrings(b))return json({error:'The request contains characters that are not allowed.'},400);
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
  const noteCheck=V.paragraph(b.note,1,4000,'The review notes');if(!noteCheck.ok)return bad(noteCheck.error);const note=noteCheck.value;
  let score:number|null=null;if(row.kind==='weekly'){const sc=V.integer(b.score,0,10,'The practical score');if(!sc.ok||typeof b.score!=='number')return bad('Add a practical score from 0 to 10.');score=sc.value;}
  await db.prepare('UPDATE submissions SET review=?,review_score=?,reviewed_by=?,reviewed_at=? WHERE id=?').bind(note,score,staff.id,Date.now(),id).run();await auditEvent(staff,'report-review',id);return json({ok:true});
 }
 if(action==='clone-definition'){
  const a=await db.prepare('SELECT * FROM assessments WHERE id=?').bind(id).first<Assessment>();if(!a||!(isAdminRole(staff.role)||a.kind==='weekly'&&await teaches(staff,a.course_id)))return json({error:'This assessment is outside your assignment.'},403);
  const revised=crypto.randomUUID();await db.prepare('INSERT INTO assessments(id,course_id,kind,audience,week,title,definition,created) VALUES(?,?,?,?,?,?,?,?)').bind(revised,a.course_id,a.kind,a.audience,a.week,a.title+' · Revised draft',a.definition,Date.now()).run();await auditEvent(staff,'assessment-revised-draft',revised);return json({ok:true,id:revised});
 }
 if(action==='save-definition'||action==='state'){
  const a=await db.prepare('SELECT * FROM assessments WHERE id=?').bind(id).first<Assessment>();if(!a||!(isAdminRole(staff.role)||a.kind==='weekly'&&await teaches(staff,a.course_id)))return json({error:'This assessment is outside your assignment.'},403);
  if(action==='state'){
   if(!isAdminRole(staff.role))return json({error:'Only administrators may publish or archive.'},403);
   const ver=V.integer(b.version,0,1_000_000_000,'The version');if(!ver.ok)return bad('Reload the paper and try again.');
   const state=str(b.state);if(!['published','archived'].includes(state)||a.state==='archived')return json({error:'Invalid publication state.'},400);
   if(state==='published'&&(a.state!=='draft'||b.reviewed!==true||!validDefinition(parseDefinition(a))))return json({error:'Review the question paper before publishing.'},400);
   if(state==='published'&&a.kind==='weekly'){const issue=weeklySyllabusIssue(a.course_id,await getContent(a.course_id,db),parseDefinition(a),a.week);if(issue)return json({error:issue},409);}
   const o=V.moment(b.opens??0,'The release time'),c=V.moment(b.closes??0,'The closing time');if(!o.ok)return bad(o.error);if(!c.ok)return bad(c.error);const opens=o.value,closes=c.value;if(closes&&closes<=opens)return bad('The closing time must be after the release time.');
   const result=await db.prepare('UPDATE assessments SET state=?,opens=?,closes=?,version=version+1 WHERE id=? AND version=?').bind(state,opens,closes,id,b.version).run();if(!result.meta.changes)return json({error:'Another staff member changed this paper. Reload it.'},409);
  }else{
   const ver=V.integer(b.version,0,1_000_000_000,'The version');if(!ver.ok)return bad('Reload the paper and try again.');
   const ttl=b.title===undefined||b.title===''?({ok:true as const,value:a.title}):V.line(b.title,3,180,'The title');if(!ttl.ok)return bad(ttl.error);
   if(a.state!=='draft'||!validDefinition(b.definition))return json({error:'Only a valid draft can be edited. Published question papers are immutable.'},400);
   const result=await db.prepare("UPDATE assessments SET definition=?,title=?,version=version+1 WHERE id=? AND version=? AND state='draft'").bind(JSON.stringify(b.definition),ttl.value,id,b.version).run();if(!result.meta.changes)return json({error:'Another staff member changed this paper. Reload it.'},409);
  }
  await auditEvent(staff,action,id);return json({ok:true});
 }
 if(action==='module-save'){
  const course=str(b.course),lessonRules=V.check({week:V.integer(b.week,1,500,'The week'),title:V.line(b.title,3,180,'The lesson title'),content:V.paragraph(b.content,1,20000,'The lesson'),activity:V.paragraph(b.activity,1,4000,'The activity'),state:V.oneOf(b.state??'draft',['draft','published'] as const,'Lesson state')});
  if(!lessonRules.ok)return bad(Object.values(lessonRules.errors)[0]);const {week,title,content,activity,state}=lessonRules.values;
  if(!await teaches(staff,course))return json({error:'Course access is not permitted.'},403);if(state==='published'&&!isAdminRole(staff.role))return json({error:'Administrator review is required to publish lessons.'},403);
  const c=await db.prepare('SELECT weeks FROM courses WHERE id=?').bind(course).first<{weeks:number}>();if(!c||!Number.isInteger(week)||week<1||week>c.weeks||!title||!content||!activity)return json({error:'Add a valid course week, title, lesson and activity.'},400);
  const old=id?await db.prepare('SELECT course_id,state FROM modules WHERE id=?').bind(id).first<any>():null;if(id&&(!old||old.course_id!==course)||old?.state==='published'&&!isAdminRole(staff.role))return json({error:'Lesson access is not permitted.'},403);
  const moduleId=id||crypto.randomUUID();await db.prepare('INSERT INTO modules(id,course_id,week,title,content,activity,state) VALUES(?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET week=excluded.week,title=excluded.title,content=excluded.content,activity=excluded.activity,state=excluded.state').bind(moduleId,course,week,title,content,activity,state).run();await auditEvent(staff,'module-save',moduleId);return json({ok:true,id:moduleId});
 }
 if(!isAdminRole(staff.role))return json({error:'Administrator access is required.'},403);
 if(action==='seed-catalogue'){
  const statements=catalogue.flatMap(c=>[db.prepare('INSERT INTO courses(id,title,category,summary,duration,fee,weeks) VALUES(?,?,?,?,?,0,?) ON CONFLICT(id) DO NOTHING').bind(c.id,c.title,c.category,c.summary,c.duration,c.weeks),...(initialFees[c.id] ? [db.prepare('INSERT INTO course_fees(course_id,amount,updated_by,updated) VALUES(?,?,?,?) ON CONFLICT(course_id) DO NOTHING').bind(c.id,initialFees[c.id],'seed',Date.now())] : [])]);
  for(const audience of ['school','college','professional'])statements.push(db.prepare('INSERT INTO assessments(id,course_id,kind,audience,week,title,definition,created) VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING').bind('career-'+audience,'','career',audience,0,'Career exploration · '+audience,JSON.stringify(careerDefinition(audience)),Date.now()));
  await db.batch(statements);await auditEvent(staff,'catalogue-initialise','55-courses');return json({ok:true,courses:catalogue.length});
 }
 if(action==='seed-course'){
  const c=catalogue.find(c=>c.id===id);if(!c||!await db.prepare('SELECT id FROM courses WHERE id=?').bind(id).first())return json({error:'Initialise the catalogue first.'},400);
  const alignmentIssue=weeklySyllabusIssue(c.id,await getContent(c.id,db));if(alignmentIssue)return json({error:alignmentIssue},409);
  const statements=Array.from({length:c.weeks},(_,i)=>db.prepare('INSERT INTO assessments(id,course_id,kind,week,title,definition,created) VALUES(?,?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING').bind(c.id+'-week-'+(i+1),c.id,'weekly',i+1,c.title+' · Week '+(i+1),JSON.stringify(weeklyDefinition(c,i+1)),Date.now()));
  if(c.id==='computer-basics')for(const l of allLessons)statements.push(db.prepare('INSERT INTO modules(id,course_id,week,title,content,activity) VALUES(?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING').bind('computer-basics-'+l.id,c.id,Number(l.id.split('-')[0]),l.title,[l.intro,...l.sections.map(s=>s.title+'\n'+s.text)].join('\n\n'),l.activity));
  await db.batch(statements);await auditEvent(staff,'course-checkpoints-initialise',id);return json({ok:true,count:c.weeks});
 }
 if(action==='assign'){
  const kind=str(b.kind),target=str(b.target),enabled=b.enabled!==false;
  const account=await db.prepare('SELECT role,audience FROM students WHERE id=?').bind(id).first<any>();if(!account)return json({error:'Account not found.'},404);
  if(kind==='enrol'||kind==='trainer'){
   if(account.role!==(kind==='enrol'?'learner':'trainer')||!await db.prepare('SELECT id FROM courses WHERE id=?').bind(target).first())return json({error:'The role and course assignment do not match.'},400);
   if(kind==='enrol'){const st=V.moment(b.starts,'The course start date',{required:true});if(!st.ok)return bad(st.error);const starts=st.value;await db.prepare('INSERT INTO enrolments(student_id,course_id,starts,active) VALUES(?,?,?,?) ON CONFLICT(student_id,course_id) DO UPDATE SET starts=excluded.starts,active=excluded.active').bind(id,target,starts,enabled?1:0).run();}
   else if(enabled)await db.prepare('INSERT INTO teaching(staff_id,course_id) VALUES(?,?) ON CONFLICT(staff_id,course_id) DO NOTHING').bind(id,target).run();else await db.prepare('DELETE FROM teaching WHERE staff_id=? AND course_id=?').bind(id,target).run();
  }else if(kind==='counsellor'){
   const learner=await db.prepare('SELECT role FROM students WHERE id=?').bind(target).first<any>();if(account.role!=='counsellor'||learner?.role!=='learner')return json({error:'Choose a counsellor and learner.'},400);
   if(enabled)await db.prepare('INSERT INTO counselling(staff_id,student_id) VALUES(?,?) ON CONFLICT(staff_id,student_id) DO NOTHING').bind(id,target).run();else await db.prepare('DELETE FROM counselling WHERE staff_id=? AND student_id=?').bind(id,target).run();
  }else return json({error:'Unknown assignment type.'},400);
  await auditEvent(staff,'assignment-'+kind,id+':'+target);return json({ok:true});
 }
 if(action==='consent'){
  if(typeof b.enabled!=='boolean')return bad('Say whether consent is given or withdrawn.');
  const nc=b.enabled?V.line(b.note,3,500,'The consent reference'):V.line(b.note||'withdrawn',1,500,'The note');if(!nc.ok)return bad(nc.error);const note=b.enabled?nc.value:(typeof b.note==='string'?b.note.trim().slice(0,500):'');
  await db.prepare("UPDATE students SET consent=?,consent_note=? WHERE id=? AND role='learner'").bind(b.enabled===true?1:0,note,id).run();await auditEvent(staff,'consent-update',id);return json({ok:true});
 }
 return json({error:'Unknown operation.'},400);
 }catch(e){const p=dbProblem(e);if(p)return json({error:p.message},p.status);console.error('API error lms:',e instanceof Error?e.message:'unknown');return json({error:'The request could not be completed. Please try again.'},503);}}
