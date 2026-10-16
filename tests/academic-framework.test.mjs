import test from 'node:test';import assert from 'node:assert/strict';
import {loadLib} from './load-ts.mjs';import {newDb} from './pg-adapter.mjs';
const load=await loadLib(['assessment-centre','gradebook','written-delivery','learning','ops','rbac','insights']);
const A=await load('assessment-centre'),G=await load('gradebook'),D=await load('written-delivery'),L=await load('learning'),O=await load('ops');
const {db,pg}=await newDb();const NOW=Date.now(),START=NOW-30*86400000;
const roles={admin:'admin',head:'academic_head',t1:'trainer',t2:'trainer',l1:'learner',l2:'learner',finance:'finance_admin',parent:'parent',counsellor:'counsellor',recruiter:'recruiter'};
for(const [id,role]of Object.entries(roles))await db.prepare('INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role) VALUES(?,?,?,?,?,?,?,?,?)').bind(id,id,id+'@test.in','9000000000','Test','h','s',NOW,role).run();
const actor=id=>({id,role:roles[id]}),denied=(p,status)=>assert.rejects(p,e=>e.status===status);
await pg.exec(`INSERT INTO courses(id,title,category,summary,duration,fee,weeks) VALUES ('c1','Computer Basics','Other','Test','2w',0,2),('c2','Tally','Other','Test','2w',0,2);
INSERT INTO teaching(staff_id,course_id) VALUES ('t1','c1'),('t2','c1'),('t2','c2');
INSERT INTO batches(id,code,course_id,mode,trainer_id,capacity,starts_on,status,created) VALUES ('b1','CB','c1','online','t1',20,${START},'running',${NOW}),('old','CB-OLD','c1','online','t1',20,${START},'completed',${NOW}),('other','CB-OTHER','c1','online','t2',20,${START},'running',${NOW}),('b2','TA','c2','online','t2',20,${START},'running',${NOW});
INSERT INTO enrolments(student_id,course_id,starts,active) VALUES ('l1','c1',${START},1),('l1','c2',${START},1),('l2','c1',${START},1);
INSERT INTO batch_members(batch_id,student_id,status,joined) VALUES ('b1','l1','active',${START}),('old','l1','withdrawn',${START}),('b2','l1','active',${START}),('other','l2','active',${START});`);
for(const [i,b,status,held]of [[1,'b1','present','held'],[2,'old','present','held'],[3,'b1','excused','held'],[4,'b1','absent','cancelled'],[5,'b2','absent','held'],[6,'b2','absent','held'],[7,'b2','absent','held']]){
 await db.prepare('INSERT INTO batch_sessions(id,batch_id,trainer_id,starts,ends,status) VALUES(?,?,?,?,?,?)').bind('s'+i,b,b==='b2'?'t2':'t1',START+i*7200000,START+i*7200000+3600000,held).run();
 await db.prepare('INSERT INTO attendance(session_id,student_id,status,marked_by,marked_at) VALUES(?,?,?,?,?)').bind('s'+i,'l1',status,'admin',NOW).run();
}
test('certificate and gradebook attendance isolate courses and retain previous same-course batch records',async()=>{
 const c1=await O.attendanceSummary(db,'l1',undefined,'c1'),c2=await O.attendanceSummary(db,'l1',undefined,'c2');assert.equal(c1.percent,100);assert.equal(c1.present,2);assert.equal(c1.excused,1);assert.equal(c2.percent,0);assert.equal((await O.attendanceSummary(db,'l1')).percent,40);
 const check=(await L.certificateEligibility(db,'l1','c1')).checks.find(c=>c.name.startsWith('Attendance'));assert.equal(check.ok,true);assert.equal(check.detail,'100%');
 assert.equal((await L.certificateEligibility(db,'l1','c2')).checks.find(c=>c.name.startsWith('Attendance')).ok,false);
 assert.equal((await G.readGradebook(db,actor('l1'),'c1')).attendance.percent,100);
});
let task,sub;
test('historical written records remain stored but cannot enter the quiz-only Assessment Centre',async()=>{
 task=(await L.createAssignment(db,actor('head'),{courseId:'c1',week:1,title:'Organise files',brief:'Create a folder and save the requested files in it.',deliveryMode:'batch'})).id;
 await denied(A.assessmentTransition(db,actor('head'),'c1','written',task,'submit'),403);
 assert.ok(!(await A.assessmentCentre(db,actor('head'),'c1')).items.some(i=>i.source==='written'));
 await L.submitAssignmentForReview(db,actor('head'),task);
 await denied(A.assessmentTransition(db,actor('head'),'c1','written',task,'approve'),403);
 await L.approveAssignment(db,actor('admin'),task);
 await denied(D.assignWritten(db,actor('t1'),task,'b1'),409);
 await L.publishAssignment(db,actor('head'),task);
 assert.equal((await L.availableAssignments(db,actor('l1'))).some(a=>a.id===task),false);
 await denied(L.submissionContext(db,actor('l1'),task),404);
 await denied(D.assignWritten(db,actor('t2'),task,'b1'),403);
 await denied(D.assignWritten(db,actor('admin'),task,'b2'),400);
 await D.assignWritten(db,actor('t1'),task,'b1');await denied(D.assignWritten(db,actor('t1'),task,'b1'),409);
 assert.ok((await L.availableAssignments(db,actor('l1'))).some(a=>a.id===task));assert.ok(!(await L.availableAssignments(db,actor('l2'))).some(a=>a.id===task));
 await denied(L.submissionContext(db,actor('l2'),task),404);
 sub=(await L.submitWork(db,actor('l1'),task,'PRIVATE SUBMITTED FILE CONTENT')).id;
});
test('quiz-only gradebook hides retired written entries while preserving stored history',async()=>{
 await L.reviewSubmission(db,actor('t1'),sub,{status:'accepted',score:88,feedback:'The folder and required files are correctly organised.'});
 for(const who of ['l1','t1','head','admin']){const g=await G.readGradebook(db,actor(who),'c1','l1');assert.ok(!g.entries.some(e=>e.id==='written:'+sub));assert.ok(!JSON.stringify(g).includes('PRIVATE SUBMITTED FILE CONTENT'));}
 const row=await db.prepare('SELECT score,content FROM assignment_submissions WHERE id=?').bind(sub).first();assert.equal(row.score,88);assert.equal(row.content,'PRIVATE SUBMITTED FILE CONTENT');
});
test('gradebook protects unrelated learners and restricted staff roles',async()=>{
 await denied(G.readGradebook(db,actor('l1'),'c1','l2'),404);await denied(G.readGradebook(db,actor('t1'),'c1','l2'),404);await denied(G.readGradebook(db,actor('t1'),'c2','l1'),404);
 await denied(G.readGradebook(db,null,'c1'),403);
 for(const who of ['finance','parent','counsellor','recruiter']){await denied(G.readGradebook(db,actor(who),'c1'),403);await denied(A.assessmentCentre(db,actor(who),'c1'),403);}
 await denied(A.assessmentCentre(db,actor('l1'),'c1'),403);
});
test('unreleased quiz marks and answer keys never enter the learner gradebook',async()=>{
 await pg.exec(`INSERT INTO quizzes(id,course_id,title,kind,week,duration_minutes,pass_percent,max_attempts,pool_size,state,created_by,approved_by,results_release,created) VALUES ('q','c1','Week 1 quiz','weekly',1,20,50,1,20,'published','head','admin','manual',${NOW});
 INSERT INTO quiz_attempts(id,quiz_id,student_id,attempt_no,started,deadline,status,served,graded,score,max_score,released,submitted_at) VALUES ('attempt','q','l1',1,${START},${NOW},'submitted','SECRET ANSWER KEY','[]',16,20,0,${NOW});`);
 const mine=await G.readGradebook(db,actor('l1'),'c1');assert.equal(mine.entries.find(e=>e.id==='quiz:attempt').score,null);assert.ok(!JSON.stringify(mine).includes('SECRET ANSWER KEY'));
 assert.equal((await G.readGradebook(db,actor('t1'),'c1','l1')).entries.find(e=>e.id==='quiz:attempt').score,16);
 await pg.exec("UPDATE quiz_attempts SET released=1 WHERE id='attempt'");const released=(await G.readGradebook(db,actor('l1'),'c1')).entries.find(e=>e.id==='quiz:attempt');assert.equal(released.percent,80);
});
test('legacy weekly evidence is projected separately without altering original definitions or keys',async()=>{
 const report=JSON.stringify({knowledgeScore:3,knowledgeTotal:4,feedback:[{answer:'PRIVATE LEGACY KEY'}]});
 await db.prepare("INSERT INTO assessments(id,course_id,kind,audience,week,title,definition,state,created) VALUES('legacy','c1','weekly','all',1,'Old paper','{}','published',?)").bind(NOW).run();
 await db.prepare("INSERT INTO submissions(id,student_id,assessment_id,answers,snapshot,report,review_score,reviewed_at,created) VALUES('old-sub','l1','legacy','{}','{}',?,8,?,?)").bind(report,NOW,NOW).run();
 const mine=await G.readGradebook(db,actor('l1'),'c1');assert.equal(mine.entries.find(e=>e.id==='legacy-knowledge:old-sub').percent,75);assert.equal(mine.entries.find(e=>e.id==='legacy-practical:old-sub').percent,80);assert.ok(!JSON.stringify(mine).includes('PRIVATE LEGACY KEY'));
 assert.deepEqual((await A.assessmentCentre(db,actor('head'),'c1')).items.find(i=>i.source==='legacy').actions,{});
 await denied(A.assessmentTransition(db,actor('admin'),'c1','legacy','legacy','approve'),403);
});

test('gradebook honors after-close release and keeps a future window masked',async()=>{
 await pg.exec("UPDATE quizzes SET results_release='after_close',closes=1 WHERE id='q'; UPDATE quiz_attempts SET released=0,window_closes=1 WHERE id='attempt'");
 let row=(await G.readGradebook(db,actor('l1'),'c1')).entries.find(e=>e.id==='quiz:attempt');assert.equal(row.percent,80);assert.equal(row.released,true);
 await db.prepare("UPDATE quiz_attempts SET window_closes=? WHERE id='attempt'").bind(Date.now()+86400000).run();
 row=(await G.readGradebook(db,actor('l1'),'c1')).entries.find(e=>e.id==='quiz:attempt');assert.equal(row.score,null);assert.equal(row.released,false);
});

test('institute attendance reporting excludes excused marks and cancelled classes',async()=>{const I=await load('insights');const data=await I.instituteInsights(db,actor('admin'),NOW);assert.equal(data.attendance.rate,40);assert.equal(data.attendance.total,5);});
