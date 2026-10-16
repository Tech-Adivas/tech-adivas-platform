import test from 'node:test';
import assert from 'node:assert/strict';
import {loadLib} from './load-ts.mjs';
const load=await loadLib(['assignment-rubric']);const {defaultAssignmentRubric}=await load('assignment-rubric');
test('suggested marking guides match Computer Basics and return independent editable copies',()=>{
 const c=defaultAssignmentRubric('computer-basics');assert.equal(c.length,3);assert.deepEqual(c.map(x=>x.weight),[50,30,20]);assert.match(c[1].criterion,/files/);assert.match(c[2].criterion,/safe/);
 for(const id of ['computer-basics','tally-prime-gst','other'])assert.equal(defaultAssignmentRubric(id).reduce((a,x)=>a+x.weight,0),100);
 c[0].weight=1;assert.equal(defaultAssignmentRubric('computer-basics')[0].weight,50);
});
