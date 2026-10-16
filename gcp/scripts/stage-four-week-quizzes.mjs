/** Draft-only import. Does not approve, publish, assign quizzes, or change existing content or attempts. */
import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
import {createHash,randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
const {Pool}=createRequire(process.env.QUIZ_DRAFT_PACKAGE || '/app/package.json')('pg');
const pack=JSON.parse(process.env.QUIZ_DRAFT_PACK ? gunzipSync(Buffer.from(process.env.QUIZ_DRAFT_PACK,'base64')).toString() : await readFile(process.env.QUIZ_DRAFT_FILE,'utf8'));
const apply=process.env.QUIZ_DRAFT_APPLY==='1';
const local=process.env.QUIZ_DRAFT_LOCAL==='1';if(local)assert.ok(['127.0.0.1','localhost'].includes(process.env.PGHOST));
assert.equal(pack.quizzes.length,8);assert.equal(new Set(pack.quizzes.map(q=>q.courseId+q.week)).size,8);
const p=new Pool({max:1,connectionTimeoutMillis:15000}),db=await p.connect();
const hash=s=>createHash('sha256').update(s).digest('hex');
try{
 await db.query(apply?'BEGIN':'BEGIN READ ONLY');
 if(apply)await db.query('SELECT pg_advisory_xact_lock(41520261015)');
 const ids=['computer-basics','tally-prime-gst'];
 const courses=(await db.query('SELECT id,weeks,active FROM courses WHERE id=ANY($1)',[ids])).rows;
 assert.equal(courses.length,2);assert.ok(courses.every(c=>Number(c.active)===1));
 const sources=(await db.query("SELECT course_id,version,body FROM course_content_versions WHERE course_id=ANY($1) AND status IN ('published','scheduled_review')"+(apply?' FOR SHARE':''),[ids])).rows;
 if(!local){for(const id of ids){const row=sources.find(v=>v.course_id===id);assert.ok(row,'Missing published curriculum '+id);assert.equal(hash(row.body),pack.sourceHashes[id],'Published syllabus changed '+id);}}
 let createdQuestions=0,createdQuizzes=0,existingQuestions=0,existingQuizzes=0;
 for(const z of pack.quizzes){
  assert.ok(ids.includes(z.courseId));assert.ok(z.week>=1&&z.week<=4);assert.equal(z.questions.length,20);assert.ok(z.week<=Number(courses.find(c=>c.id===z.courseId).weeks));
  assert.deepEqual(z.questions.reduce((a,q)=>(a[q.type]=(a[q.type]||0)+1,a),{}),{mcq:8,multi:4,sequence:4,match:4});
  for(const q of z.questions){
   assert.equal(q.courseId,z.courseId);assert.equal(q.week,z.week);assert.equal(q.marks,1);assert.equal(q.source,'ai_assisted_draft');
   const body=JSON.stringify({en:q.en,ta:q.ta}),key=JSON.stringify(q.answer??null);
   const old=(await db.query('SELECT q.*,k.answer FROM questions q LEFT JOIN question_keys k ON k.question_id=q.id WHERE q.id=$1',[q.id])).rows[0];
   if(old){assert.equal(old.course_id,z.courseId);assert.equal(Number(old.week),z.week);assert.equal(old.created_by,pack.author);assert.equal(old.source,'ai_assisted_draft');assert.deepEqual(JSON.parse(old.body),JSON.parse(body),'Existing question edited '+q.id);assert.deepEqual(JSON.parse(old.answer),JSON.parse(key));existingQuestions++;continue;}
   if(apply){await db.query("INSERT INTO questions(id,course_id,week,skill,tier,type,difficulty,marks,body,source,review_status,created_by,created) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,'ai_assisted_draft','under_review',$10,$11)",[q.id,z.courseId,z.week,q.skill,q.tier,q.type,q.difficulty,q.marks,body,pack.author,Date.now()]);await db.query('INSERT INTO question_keys(question_id,answer) VALUES($1,$2)',[q.id,key]);}
   createdQuestions++;
  }
  const old=(await db.query('SELECT * FROM quizzes WHERE id=$1',[z.id])).rows[0];
  if(old){assert.equal(old.created_by,pack.author);assert.equal(old.course_id,z.courseId);assert.equal(Number(old.week),z.week);assert.equal(Number(old.pool_size),20);existingQuizzes++;continue;}
  if(apply){await db.query("INSERT INTO quizzes(id,course_id,title,kind,week,tier,duration_minutes,pass_percent,max_attempts,pool_size,results_release,state,created_by,created) VALUES($1,$2,$3,'weekly',$4,NULL,$5,$6,$7,20,$8,'draft',$9,$10)",[z.id,z.courseId,z.title,z.week,z.durationMinutes,z.passPercent,z.maxAttempts,z.resultsRelease,pack.author,Date.now()]);await db.query('INSERT INTO audit(id,actor,role,action,resource,created) VALUES($1,$2,$3,$4,$5,$6)',[randomUUID(),pack.author,'operator','weekly-mixed-quiz-drafted',JSON.stringify({quizId:z.id,course:z.courseId,week:z.week,questionIds:z.questions.map(q=>q.id),sourceVersion:pack.sources[z.courseId].version,poolPendingQuestionApproval:true}),Date.now()]);}
  createdQuizzes++;
 }
 if(apply){
  const qids=pack.quizzes.flatMap(z=>z.questions.map(q=>q.id)),zids=pack.quizzes.map(z=>z.id);
  const questions=(await db.query('SELECT review_status,count(*) AS n FROM questions WHERE id=ANY($1) GROUP BY review_status',[qids])).rows;
  const quizzes=(await db.query('SELECT state,count(*) AS n FROM quizzes WHERE id=ANY($1) GROUP BY state',[zids])).rows;
  assert.equal(questions.reduce((a,r)=>a+Number(r.n),0),160);assert.equal(quizzes.reduce((a,r)=>a+Number(r.n),0),8);
  const linked=(await db.query('SELECT count(*) AS n FROM quiz_pool WHERE quiz_id=ANY($1)',[zids])).rows[0];
  console.log('FOUR_WEEK_QUIZ_VERIFIED '+JSON.stringify({questions,quizzes,poolLinks:Number(linked.n),publishedByThisImport:0,assignedByThisImport:0}));
 }
 await db.query(apply?'COMMIT':'ROLLBACK');
 console.log('FOUR_WEEK_QUIZ_RESULT '+JSON.stringify({applied:apply,local,createdQuestions,createdQuizzes,existingQuestions,existingQuizzes,questionState:'under_review',quizState:'draft',poolSelection:'after independent question approval',author:pack.author}));
}catch(e){await db.query('ROLLBACK').catch(()=>{});throw e;}finally{db.release();await p.end();}
