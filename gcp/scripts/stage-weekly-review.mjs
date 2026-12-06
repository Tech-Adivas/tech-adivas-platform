// Stages reviewed replacements as DRAFTS only. Never updates a published assessment or learner attempt.
// WEEKLY_REVIEW_PLAN is base64 JSON containing optimistic-lock expectations from a read-only snapshot.
// node gcp/scripts/stage-weekly-review.mjs check|apply
import {Pool} from 'pg';
import {readFile} from 'node:fs/promises';
import {createHash,randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
const apply=process.argv[2]==='apply';
assert.ok(['check','apply'].includes(process.argv[2]),'Choose check or apply');
const plan=JSON.parse(Buffer.from(process.env.WEEKLY_REVIEW_PLAN||'','base64').toString());
const pack=JSON.parse(await readFile('content/weekly-papers/aligned-review-2026-10-15.json','utf8'));
const hash=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
assert.equal(plan.operations.length,14);assert.deepEqual([...new Set(plan.operations.map(o=>o.courseId))].sort(),['computer-basics','tally-prime-gst']);
const p=new Pool({max:1,connectionTimeoutMillis:15000}),db=await p.connect();
try{
 await db.query(apply?'BEGIN':'BEGIN READ ONLY');
 if(apply)await db.query('SELECT pg_advisory_xact_lock(71420261015)');
 const ids=Object.keys(pack);
 const courses=(await db.query('SELECT id,weeks FROM courses WHERE id=ANY($1::text[])'+(apply?' FOR SHARE':''),[ids])).rows;
 const live=(await db.query("SELECT course_id,version,body FROM course_content_versions WHERE course_id=ANY($1::text[]) AND status IN ('published','scheduled_review')"+(apply?' FOR SHARE':''),[ids])).rows;
 for(const id of ids){const v=live.filter(v=>v.course_id===id);assert.equal(v.length,1,'Expected one published syllabus for '+id);assert.equal(Number(courses.find(c=>c.id===id)?.weeks),pack[id].weeks.length);const body=JSON.parse(v[0].body);assert.equal(hash(body),plan.sourceHashes[id],'Published curriculum changed: '+id);assert.deepEqual(body.weeks.map(({n,title,theory})=>({n,title,theory})),pack[id].sourceWeeks);}
 const current=(await db.query("SELECT id,course_id,week,definition,state,version FROM assessments WHERE course_id=ANY($1::text[]) AND kind='weekly'"+(apply?' FOR UPDATE':''),[ids])).rows;
 const known=new Set([...plan.previous.map(x=>x.id),...plan.operations.map(x=>x.id)]);assert.ok(current.every(r=>known.has(r.id)),'Additional papers appeared; take a fresh review snapshot');
 for(const old of plan.previous){const row=current.find(r=>r.id===old.id);assert.ok(row,'Existing assessment disappeared: '+old.id);const op=plan.operations.find(o=>o.id===old.id),already=op&&row.state==='draft'&&hash(JSON.parse(row.definition))===hash(pack[op.courseId].weeks[op.week-1]);if(already)continue;assert.equal(row.state,old.state,'State changed: '+old.id);assert.equal(Number(row.version),old.version,'Version changed: '+old.id);assert.equal(hash(JSON.parse(row.definition)),old.hash,'Questions changed: '+old.id);}
 let created=0,updated=0,alreadyStaged=0;const staged=[];
 for(const op of plan.operations){const definition=pack[op.courseId]?.weeks[op.week-1];assert.ok(definition);assert.equal(definition.alignment.week,op.week);assert.equal(definition.alignment.courseId,op.courseId);assert.equal(definition.questions.length,6);assert.equal(definition.questions.filter(q=>q.type==='choice').length,5);assert.ok(definition.questions.filter(q=>q.type==='choice').every(q=>Number.isInteger(q.answer)&&q.answer>=0&&q.answer<q.options.length));const row=current.find(r=>r.id===op.id);
  if(row){assert.equal(row.course_id,op.courseId);assert.equal(Number(row.week),op.week);}
  if(row&&row.state==='draft'&&hash(JSON.parse(row.definition))===hash(definition)){alreadyStaged++;staged.push(op.id);continue;}
  if(op.action==='update'){
   assert.ok(row&&row.state==='draft','Only a draft may be updated');assert.equal(Number(row.version),op.expectedVersion);
   const usage=(await db.query('SELECT (SELECT count(*) FROM submissions WHERE assessment_id=$1)+(SELECT count(*) FROM drafts WHERE assessment_id=$1) AS n',[op.id])).rows[0];assert.equal(Number(usage.n),0,'A paper with learner work cannot be replaced');
   if(apply){const r=await db.query("UPDATE assessments SET title=$1,definition=$2,version=version+1 WHERE id=$3 AND state='draft' AND version=$4",[op.title,JSON.stringify(definition),op.id,op.expectedVersion]);assert.equal(r.rowCount,1);}updated++;
  }else{
   assert.ok(!row,'Planned replacement id is already occupied');if(apply)await db.query("INSERT INTO assessments(id,course_id,kind,week,title,definition,state,created) VALUES($1,$2,'weekly',$3,$4,$5,'draft',$6)",[op.id,op.courseId,op.week,op.title,JSON.stringify(definition),Date.now()]);created++;
  }
  if(apply)await db.query('INSERT INTO audit(id,actor,role,action,resource,created) VALUES($1,$2,$3,$4,$5,$6)',[randomUUID(),'weekly-syllabus-review','operator','weekly-paper-draft-aligned',JSON.stringify({id:op.id,course:op.courseId,week:op.week,replaces:op.replaces||null}),Date.now()]);staged.push(op.id);
 }
 for(const old of plan.previous.filter(p=>p.state==='published')){const r=(await db.query('SELECT state,version,definition FROM assessments WHERE id=$1',[old.id])).rows[0];assert.equal(r.state,'published');assert.equal(Number(r.version),old.version);assert.equal(hash(JSON.parse(r.definition)),old.hash);}
 await db.query(apply?'COMMIT':'ROLLBACK');
 console.log('WEEKLY_REVIEW_RESULT '+JSON.stringify({applied:apply,created,updated,alreadyStaged,published:0,unchangedPublished:plan.previous.filter(p=>p.state==='published').length,draftIds:staged}));
}catch(e){await db.query('ROLLBACK').catch(()=>{});throw e;}finally{db.release();await p.end();}
