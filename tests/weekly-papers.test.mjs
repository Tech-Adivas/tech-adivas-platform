import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {loadLib} from './load-ts.mjs';
const load=await loadLib(['lms-bank','weekly-papers','catalogue']);
const B=await load('lms-bank'),W=await load('weekly-papers'),{catalogue}=await load('catalogue');
const ids=['tally-prime-gst','computer-basics'];
const content=id=>JSON.parse(readFileSync(`content/courses/${id}.json`,'utf8'));

test('all fourteen weekly papers match the current syllabus and have checked bilingual keys and a practical',()=>{
 const stems=new Set();let papers=0;
 for(const id of ids){const c=content(id),course=catalogue.find(c=>c.id===id);assert.equal(W.weeklySyllabusIssue(id,c),null);
  for(const week of c.weeks){const d=B.weeklyDefinition(course,week.n);papers++;assert.ok(B.validDefinition(d));assert.equal(d.alignment.weekTitle,week.title);assert.deepEqual(d.alignment.topics,week.theory);assert.equal(W.weeklySyllabusIssue(id,c,d,week.n),null);
   const choices=d.questions.filter(q=>q.type==='choice'),tasks=d.questions.filter(q=>q.type==='text');assert.equal(choices.length,5);assert.equal(tasks.length,1);assert.ok(tasks[0].rubric.includes('Expected:'));assert.ok(tasks[0].rubric.includes('0–2 each'));
   for(const q of d.questions){assert.match(q.ta,/[\u0b80-\u0bff]/);assert.ok(!stems.has(q.q),'question repeated in another week: '+q.q);stems.add(q.q);if(q.type==='choice'){assert.ok(q.why?.includes(' / '));assert.ok(q.bankRef);assert.ok(q.options[q.answer]);}}
   assert.equal(B.createReport(d,Object.fromEntries(choices.map(q=>[q.id,q.answer])),'weekly').knowledgeScore,5);
  }
 }
 assert.equal(papers,14);
});
test('Computer Basics weeks five and six generate successfully; out-of-syllabus weeks fail',()=>{
 const c=catalogue.find(c=>c.id==='computer-basics');for(const w of [5,6])assert.ok(B.validDefinition(B.weeklyDefinition(c,w)));
 for(const id of ids){assert.throws(()=>B.weeklyDefinition(catalogue.find(c=>c.id===id),0),RangeError);assert.throws(()=>B.weeklyDefinition(catalogue.find(c=>c.id===id),content(id).weeks.length+1),RangeError);}
});
test('publishing guard rejects stale syllabuses, missing alignment and papers moved to another week',()=>{
 for(const id of ids){const c=content(id),d=W.alignedWeeklyDefinition(id,1);assert.ok(W.weeklySyllabusIssue(id,c,d,2));const noAlignment=structuredClone(d);delete noAlignment.alignment;assert.ok(W.weeklySyllabusIssue(id,c,noAlignment,1));c.weeks[0].theory.push('New teaching topic requiring review');assert.ok(W.weeklySyllabusIssue(id,c,d,1));}
 assert.equal(W.weeklySyllabusIssue('other-course',null),null);
});
test('learner definitions never expose answer keys, model answers or internal source metadata',()=>{
 for(const id of ids)for(let n=1;n<=content(id).weeks.length;n++){const d=W.alignedWeeklyDefinition(id,n),p=B.publicDefinition(d);assert.equal(p.questions.length,6);assert.ok(!('alignment'in p));for(const q of p.questions)for(const k of ['answer','why','rubric','bankRef'])assert.ok(!(k in q));}
});
test('voucher and reconciliation questions stay in the taught weeks and numeric answers are consistent',()=>{
 const week3=W.alignedWeeklyDefinition('tally-prime-gst',3);assert.deepEqual(week3.questions.filter(q=>q.type==='choice').map(q=>q.bankRef),['TPGST-2026-0067','TPGST-2026-0068','TPGST-2026-0069','TPGST-2026-0070','TPGST-2026-0083']);assert.ok(!week3.questions.some(q=>/bank reconciliation/i.test(q.q)));
 const gst=W.alignedWeeklyDefinition('tally-prime-gst',5).questions.find(q=>q.bankRef==='authored-given-rate-invoice');assert.match(gst.options[gst.answer],new RegExp((1000*1.18).toLocaleString('en-IN')));
 const stock=W.alignedWeeklyDefinition('tally-prime-gst',6).questions.find(q=>q.bankRef==='TPGST-2026-0137');assert.ok(stock.options[stock.answer].startsWith(String(100+60-80+5-8)));
 const basics=W.alignedWeeklyDefinition('computer-basics',4).questions;for(const[id,total]of[['CBAS-2026-0097',20+8+4],['CBAS-2026-0105',2400+1800+3600+1200],['CBAS-2026-0113',62+78+84+96]]){const q=basics.find(q=>q.bankRef===id);assert.ok(q.options[q.answer].replaceAll(',','').includes(String(total)));}
});
test('editing a generated draft cannot mutate the source paper or another request',()=>{
 const d=W.alignedWeeklyDefinition('tally-prime-gst',1);d.questions[0].answer=99;d.alignment.topics.length=0;const next=W.alignedWeeklyDefinition('tally-prime-gst',1);assert.notEqual(next.questions[0].answer,99);assert.ok(next.alignment.topics.length);
});

test('the operational staging pack matches the definitions served by the weekly generator',()=>{
 const pack=JSON.parse(readFileSync('content/weekly-papers/aligned-review-2026-10-15.json','utf8'));
 for(const id of ids)for(let n=1;n<=pack[id].weeks.length;n++)assert.deepEqual(W.alignedWeeklyDefinition(id,n),pack[id].weeks[n-1]);
});
