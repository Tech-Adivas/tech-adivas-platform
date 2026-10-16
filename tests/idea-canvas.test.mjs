import {test} from 'node:test';
import assert from 'node:assert/strict';
import {loadLib} from './load-ts.mjs';
const {ideaModel,ideaCode,IDEAS}=await(await loadLib(['idea-canvas']))('idea-canvas');
test('connected scenarios use money precision and enforce capacity review',()=>{assert.equal(ideaModel('0.10','3',30).total,.3);for(const i of IDEAS){const m=ideaModel(i.price,i.quantity,i.capacity);assert.ok(m.valid&&!m.review);assert.equal(m.available,i.capacity-Number(i.quantity));}assert.ok(ideaModel('499','31',30).review);assert.equal(ideaModel('499','31',30).available,0);});
test('invalid or excessive inputs cannot produce plausible misleading results',()=>{for(const [p,q] of [['','2'],['-1','2'],['Infinity','1'],['12.123','2'],['1','1.5'],['1','1000'],['100000','1']]){const m=ideaModel(p,q,30);assert.equal(m.valid,false);assert.equal(m.total,0);}});
test('language examples reflect the current shared scenario',()=>{for(const lang of ['Python','JavaScript','Java','C++','SQL']){const s=ideaCode(lang,'125.50','7');assert.ok(s.includes('125.5'));assert.ok(s.includes('7'));}});
