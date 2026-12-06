import test from 'node:test';
import assert from 'node:assert/strict';
import {blankLedger,currentCash,metrics,plannedFlows} from '../lib/finance-legacy/cash.ts';
import {applyAction} from '../lib/finance-legacy/actions.ts';
import {studentFeeRegister} from '../lib/finance-legacy/student-fees.ts';
const now='2026-11-03T10:00:00Z';let n=0;
function base(){const l=blankLedger('2026-11-03');l.accounts[0].opening=30000000;return l;}
function act(l,action,payload,md=true){return applyAction(l,{action,payload,requestId:'fees-'+(++n),revision:0,reason:'Confirmed historical student receipt'},'MD',md,now).ledger;}
const fee=(patch={})=>({id:'student-fee',direction:'in',amount:600000,category:'Student fees',party:'Sample learner',stream:'Education',courseName:'Sample course',enrolmentDate:'2026-10-05',owner:'Admin',expectedDate:'2026-10-05',dueDate:'2026-10-05',certainty:'confirmed',notes:'Full fee. No instalments.',...patch});
const prior=(patch={})=>({id:'student-fee',amount:600000,date:'2026-10-05',month:'2026-10',notes:'Included in opening cash',...patch});
test('fully paid historical student fee is retained with course/date and zero future collection',()=>{
 const l=act(act(base(),'plan',fee()),'priorSettlement',prior()),[r]=studentFeeRegister(l);
 assert.equal(r.plan.courseName,'Sample course');assert.equal(r.plan.enrolmentDate,'2026-10-05');assert.equal(r.lastReceiptDate,'2026-10-05');assert.equal(r.received,600000);assert.equal(r.balance,0);assert.equal(r.status,'Fully paid');assert.equal(currentCash(l),30000000);assert.equal(l.entries.length,0);assert.equal(metrics(l,'2026-11-03').received,0);assert.equal(metrics(l,'2026-11-03').collections,0);assert.deepEqual(plannedFlows(l,'2026-11-03'),[]);assert.equal(studentFeeRegister(l,'Software Services').length,0);
});
test('earlier receipts require MD, a valid pre-opening date and do not permit over-collection',()=>{
 const l=act(base(),'plan',fee());assert.throws(()=>act(l,'priorSettlement',prior(),false),/Managing Director/);assert.throws(()=>act(l,'priorSettlement',prior({date:'2026-11-03',month:'2026-11'})),/Record payment or collection/);assert.throws(()=>act(l,'priorSettlement',prior({amount:600001})),/exceed/);assert.throws(()=>act(l,'priorSettlement',prior({date:'2026-10-05',month:'2026-09'})),/historical/);
});
test('full earlier fee cannot be received again; correction reopens only its unpaid balance',()=>{
 let l=act(act(base(),'plan',fee()),'priorSettlement',prior());const e={id:'receipt',date:'2026-11-03',direction:'in',amount:100000,category:'Student fees',stream:'Education',party:'Sample learner',accountId:'bank-main',planId:'student-fee',notes:'',reference:''};assert.throws(()=>act(l,'entry',e),/exceeds/);l=act(l,'priorSettlement',prior({amount:500000}));assert.equal(studentFeeRegister(l)[0].balance,100000);assert.equal(currentCash(l),30000000);l=act(l,'entry',e);assert.equal(studentFeeRegister(l)[0].status,'Fully paid');assert.equal(studentFeeRegister(l)[0].lastReceiptDate,'2026-11-03');assert.equal(currentCash(l),30100000);l=act(l,'void',{id:e.id});assert.equal(studentFeeRegister(l)[0].lastReceiptDate,'2026-10-05');assert.equal(currentCash(l),30000000);
});
test('course details are validated and survive fee corrections',()=>{
 let l=act(base(),'plan',fee());assert.throws(()=>act(l,'plan',fee({enrolmentDate:'2026-02-30'})));assert.throws(()=>act(l,'plan',fee({category:'Rent',direction:'out'})),/Course details/);l=act(l,'plan',fee({courseName:'Corrected course'}));assert.equal(studentFeeRegister(l)[0].plan.courseName,'Corrected course');assert.equal(studentFeeRegister(l)[0].plan.enrolmentDate,'2026-10-05');
});
