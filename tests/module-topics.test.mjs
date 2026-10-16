import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {loadLib} from './load-ts.mjs';
const load=await loadLib(['module-topics']);const {moduleTopics}=await load('module-topics');
const c=JSON.parse(readFileSync('content/courses/data-analytics-power-bi.json','utf8'));
test('shared Analytics weeks do not leak Excel topics into SQL or fundamentals into Excel',()=>{
 const excel=moduleTopics(c,'M2').join(' '),sql=moduleTopics(c,'M3').join(' ');
 assert.match(excel,/PivotTables/);assert.match(excel,/XLOOKUP/);assert.match(excel,/SUMIF/);assert.doesNotMatch(excel,/Descriptive, diagnostic/);
 assert.match(sql,/INNER JOIN/);assert.doesNotMatch(sql,/PivotTables|Excel dashboard/);
});
test('Service and security topics remain attached to their own module',()=>{
 assert.match(moduleTopics(c,'M7').join(' '),/Row-level security/);
 assert.doesNotMatch(moduleTopics(c,'M9').join(' '),/Row-level security|AI-assisted DAX/);
});
test('explicit syllabus is authoritative; older week-only courses retain their outline',()=>{
 const legacy={modules:[{id:'M1',weeks:[1]}],weeks:[{n:1,theory:['First topic','Second topic']}],lessons:[]};
 assert.deepEqual(moduleTopics(legacy,'M1'),['First topic','Second topic']);
 assert.deepEqual(moduleTopics({...legacy,syllabus:{modules:[{units:['Explicit unit']}]}},'M1'),['Explicit unit']);
 assert.deepEqual(moduleTopics(legacy,'unknown'),[]);
});
