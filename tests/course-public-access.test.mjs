import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {loadLib} from './load-ts.mjs';
import {newDb} from './pg-adapter.mjs';
const load=await loadLib(['public-course-overview','curriculum-access']);
const {publicCourseOverview}=await load('public-course-overview');
const {mayReadCurriculum}=await load('curriculum-access');
test('public overview keeps concepts and selected trials but excludes private teaching material',()=>{
 const c=JSON.parse(readFileSync('content/courses/python-foundation-programming-foundation-with-python.json'));
 c.weeks[0].lab='PRIVATE_LAB';c.weeks[0].homework='PRIVATE_HOMEWORK';c.weeks[0].deliverable='PRIVATE_DELIVERABLE';
 c.syllabus.modules[0].units=['PRIVATE_SYLLABUS'];c.lessons[0].resources=[{type:'file',title:'Private file',fileId:'PRIVATE_FILE'}];
 const p=publicCourseOverview(c),s=JSON.stringify(p);
 assert.equal(p.concepts.length,c.weeks.length);assert.equal(p.modules.length,c.modules.length);
 assert.ok(p.samples.length<=2);assert.equal(p.trial.length,3);
 for(const token of ['PRIVATE_LAB','PRIVATE_HOMEWORK','PRIVATE_DELIVERABLE','PRIVATE_SYLLABUS','PRIVATE_FILE'])assert.ok(!s.includes(token),token);
 assert.deepEqual(Object.keys(p.concepts[0]).sort(),['concept','title','week']);
});
test('full curriculum admits academic staff, assigned trainers and active enrolled learners only',async()=>{
 const {db,pg}=await newDb();try{
 for(const [id,role]of [['a','academic_head'],['t','trainer'],['u','trainer'],['l','learner'],['n','learner'],['c','counsellor']])await db.prepare('INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role) VALUES(?,?,?,?,?,?,?,?,?)').bind(id,id,id+'@test.local','0','local','h','s',1,role).run();
 await pg.exec("INSERT INTO courses(id,title,category,summary,duration,fee,weeks) VALUES('preview-course','Preview','x','x','1',0,1); INSERT INTO teaching(staff_id,course_id) VALUES('t','preview-course'); INSERT INTO enrolments(student_id,course_id,starts,active) VALUES('l','preview-course',1,1)");
 for(const [id,role]of [['a','academic_head'],['t','trainer'],['l','learner']])assert.equal(await mayReadCurriculum(db,{id,role},'preview-course'),true,id);
 for(const actor of [null,{id:'u',role:'trainer'},{id:'n',role:'learner'},{id:'c',role:'counsellor'}])assert.equal(await mayReadCurriculum(db,actor,'preview-course'),false);
 await pg.exec("UPDATE enrolments SET active=0 WHERE student_id='l'");assert.equal(await mayReadCurriculum(db,{id:'l',role:'learner'},'preview-course'),false);
 }finally{await pg.close();}
});
