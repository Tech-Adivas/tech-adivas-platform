import test from 'node:test';import assert from 'node:assert/strict';import{readFileSync}from'node:fs';import{loadLib}from'./load-ts.mjs';
const load=await loadLib(['prepared-quiz-pools','course-content','grading']);
const{preparedQuizPools}=await load('prepared-quiz-pools');const{validateQuestionShape}=await load('course-content');const{gradeQuestion}=await load('grading');
const pack=JSON.parse(readFileSync('content/review-proposals/four-week-quizzes-2026-10-15/pack.json','utf8'));
test('eight prepared weekly papers each contain exactly 20 distinct mixed questions with valid keys',()=>{
 assert.equal(pack.quizzes.length,8);const ids=new Set(),stems=new Set();
 for(const z of pack.quizzes){assert.deepEqual(preparedQuizPools[z.id],{courseId:z.courseId,questionIds:z.questions.map(q=>q.id)});assert.equal(z.questions.length,20);assert.deepEqual(z.questions.reduce((a,q)=>(a[q.type]=(a[q.type]||0)+1,a),{}),{mcq:8,multi:4,sequence:4,match:4});
  for(const q of z.questions){assert.equal(q.week,z.week);assert.equal(q.courseId,z.courseId);assert.ok(!ids.has(q.id));ids.add(q.id);assert.ok(!stems.has(q.en.q));stems.add(q.en.q);assert.deepEqual(validateQuestionShape(q,8),[],q.id);assert.deepEqual(q.ta,q.en);const n=q.en.options?.length??q.en.items?.length??q.en.pairs.length;const answer=q.answer??Array.from({length:n},(_,i)=>i);assert.deepEqual(gradeQuestion({...q,itemCount:n},answer),{correct:true,earned:1});}
 }
 assert.equal(ids.size,160);
});
