import test from 'node:test';
import assert from 'node:assert/strict';
import {blankLedger,currentCash,remaining,settled,plannedFlows} from '../lib/finance-legacy/cash.ts';
import {applyAction} from '../lib/finance-legacy/actions.ts';
const now='2026-11-03T10:00:00Z';let n=0;
function base(){const l=blankLedger('2026-11-03');l.accounts[0].opening=30000000;return l;}
function act(l,action,payload,md=true){return applyAction(l,{action,payload,requestId:'person-'+(++n),revision:0,reason:'MD confirmed staff and collection details'},'MD',md,now).ledger;}
const salary=(patch={})=>({id:'salary-1',direction:'out',amount:1200000,category:'Salaries (net pay)',party:'Sample engineer',stream:'Software Services',owner:'Admin',payrollMonth:'2026-11',expectedDate:'2026-11-01',dueDate:'2026-11-01',certainty:'confirmed',notes:'',...patch});
const person=(patch={})=>({previousName:'Sample engineer',name:'Sample engineer full name',status:'active',joinedMonth:'2026-11',note:'Joined in November; exact joining day not confirmed.',...patch});
function paid(l){return act(l,'priorSettlement',{id:'salary-1',amount:1200000,date:'2026-11-01',month:'2026-11',notes:'Included in starting cash'});}
test('employee rename preserves paid salary, future plan IDs, amount, cash and linked history',()=>{
 let l=paid(act(base(),'plan',salary()));l=act(l,'plan',salary({id:'salary-2',payrollMonth:'2026-12',expectedDate:'2026-12-01',dueDate:'2026-12-01'}));const old=structuredClone(l);l=act(l,'payrollPerson',person());
 assert.equal(l.plans.length,2);assert.deepEqual(l.plans.map(p=>p.id),old.plans.map(p=>p.id));assert.equal(l.plans[0].party,'Sample engineer full name');assert.equal(l.plans[1].joinedMonth,'2026-11');assert.equal(settled(l,l.plans[0]),1200000);assert.equal(remaining(l,l.plans[1]),1200000);assert.equal(currentCash(l),30000000);assert.deepEqual(l.entries,old.entries);
});
test('relieving an employee preserves historical pay and cancels only unpaid future salary',()=>{
 let l=paid(act(base(),'plan',salary()));l=act(l,'plan',salary({id:'salary-2',payrollMonth:'2026-12',expectedDate:'2026-12-01',dueDate:'2026-12-01'}));l=act(l,'payrollPerson',person({status:'relieved',joinedMonth:undefined,stopFromMonth:'2026-12'}));assert.equal(l.plans[0].status,'open');assert.equal(l.plans[0].staffStatus,'relieved');assert.equal(settled(l,l.plans[0]),1200000);assert.equal(l.plans[1].status,'cancelled');assert.equal(currentCash(l),30000000);assert.equal(plannedFlows(l,'2026-11-03').length,0);
});
test('paid salary after stop month, duplicate renamed payroll and non-MD update are blocked',()=>{
 let l=paid(act(base(),'plan',salary()));assert.throws(()=>act(l,'payrollPerson',person(),false),/Managing Director/);assert.throws(()=>act(l,'payrollPerson',person({status:'relieved',stopFromMonth:'2026-11'})),/payment exists/);l=act(l,'plan',salary({id:'duplicate',party:'Sample engineer full name'}));assert.throws(()=>act(l,'payrollPerson',person()),/Duplicate/);
});
test('unknown staff month and stale background correction fail without changing original ledger',()=>{
 const l=act(base(),'plan',salary({payrollMonth:undefined,expectedDate:null,dueDate:null}));const old=structuredClone(l);assert.throws(()=>act(l,'payrollPerson',person({status:'relieved',stopFromMonth:'2026-11'})),/Confirm the salary month/);assert.throws(()=>act(l,'payrollPerson',person({replaceBackground:{from:'Old note',to:'New note'}})),/notes changed/);assert.deepEqual(l,old);
});
test('course fee is expected cash until linked receipts settle it; edits and voids recalculate remainder',()=>{
 let l=act(base(),'plan',{...salary(),id:'student-fee',direction:'in',category:'Student fees',party:'Sample student · DCA · instalment 1',stream:'Education',payrollMonth:undefined,amount:1000000,expectedDate:'2026-11-06',dueDate:'2026-11-06'});assert.equal(currentCash(l),30000000);assert.equal(remaining(l,l.plans[0]),1000000);
 const e={id:'fee-receipt',date:'2026-11-03',direction:'in',category:'Student fees',party:'Sample student',stream:'Education',amount:400000,accountId:'bank-main',planId:'student-fee',notes:'',reference:''};l=act(l,'entry',e);assert.equal(currentCash(l),30400000);assert.equal(remaining(l,l.plans[0]),600000);assert.equal(plannedFlows(l,'2026-11-03')[0].amount,600000);l=act(l,'entry',{...e,amount:500000});assert.equal(remaining(l,l.plans[0]),500000);l=act(l,'void',{id:e.id});assert.equal(remaining(l,l.plans[0]),1000000);assert.equal(currentCash(l),30000000);
});
