import test,{after} from 'node:test';
import assert from 'node:assert/strict';
import {newDb} from './pg-adapter.mjs';
import {loadLib} from './load-ts.mjs';
const load=await loadLib(['cashflow','finance-config']),F=await load('cashflow'),C=await load('finance-config');
const {db,pg}=await newDb();after(()=>pg.close());
const actor={id:'growth-owner',role:'learner'};
await pg.exec(`INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role,audience)
 VALUES('growth-owner','SYNTHETIC Owner','growth@example.invalid','0','Test','h','s',0,'learner','college');
 INSERT INTO finance_access VALUES('growth-owner','md');
 INSERT INTO finance_accounts(id,name,opening_on,opening_paise,balance_paise) VALUES('bank','Synthetic bank','2026-01-01',0,0);
 INSERT INTO finance_obligations(id,direction,amount_paise,original_due,expected_on,owner_id,counterparty,category,allocation,certainty)
 SELECT 'due-'||n,'receipt',1000,'2026-11-03','2026-11-03','growth-owner','Synthetic person '||n,'Student fees','education','confirmed' FROM generate_series(1,237) n;
 INSERT INTO finance_transactions(id,request_key,payload,kind,account_id,occurred_on,amount_paise,category,counterparty,allocation,method,actor_id)
 SELECT 'tx-'||n,'request-'||n,'{}','receipt','bank','2026-11-03',1,'Student fees','Synthetic person '||n,'education','upi','growth-owner' FROM generate_series(1,237) n;
 INSERT INTO finance_audit(actor_id,action,resource) SELECT 'growth-owner','test-change','row-'||n FROM generate_series(1,237) n;
 INSERT INTO finance_recurrences(id,label,direction,amount_paise,cadence,first_due,ends_on,owner_id,category,allocation)
 SELECT 'repeat-'||n,'Synthetic plan '||n,'payment',100,'monthly','2026-11-01','2026-11-01','growth-owner','Rent','shared' FROM generate_series(1,143) n;`);
test('page configuration rejects unsafe work sizes instead of silently truncating data',()=>{
 const previous=process.env.FINANCE_PAGE_SIZE;
 try{process.env.FINANCE_PAGE_SIZE='23';assert.equal(C.financePageSize(),23);assert.equal(C.financePageSize(new URLSearchParams({limit:'71'})),71);
 for(const limit of ['0','201','-1','1.5','NaN','1;DROP TABLE students'])assert.throws(()=>C.financePageSize(new URLSearchParams({limit})),{status:400});
 process.env.FINANCE_PAGE_SIZE='bad';assert.throws(()=>C.financePageSize(),/FINANCE_PAGE_SIZE/);
 }finally{if(previous===undefined)delete process.env.FINANCE_PAGE_SIZE;else process.env.FINANCE_PAGE_SIZE=previous;}
});
test('all financial lists traverse the whole dataset with changing page sizes and no duplicate or lost records',async()=>{
 for(const [read,expected] of [[F.history,237],[F.upcoming,237],[F.registerPage,237],[F.financeAudit,237],[F.recurrences,143]]){
  let before,seen=new Set(),pages=0;
  do{const limit=[17,31,67][pages%3],q=new URLSearchParams({limit:String(limit)});if(before)q.set('before',before);
   const page=await read(db,actor,q);assert.equal(page.pageSize,limit);assert.ok(page.rows.length<=limit);
   for(const row of page.rows){assert.ok(!seen.has(row.id),'same record repeated');seen.add(row.id);}
   before=page.next;assert.ok(++pages<100,'cursor did not advance');
  }while(before);
  assert.equal(seen.size,expected);
 }
 const page=await F.upcoming(db,actor,new URLSearchParams({limit:'1'}));assert.equal(page.rows[0].owner_name,'SYNTHETIC Owner');
});
test('repeat dates grow from actual date range beyond the old fixed iteration ceiling',async()=>{
 const schedule=await F.createRecurrence(db,actor,{label:'Synthetic long history',direction:'payment',amountPaise:100,cadence:'monthly',date:'1900-01-31',endsOn:'2002-03-31',ownerId:actor.id,category:'Rent',allocation:'shared'});
 const generated=await F.generateRecurrences(db,actor,'2002-03-31');assert.equal(generated.inserted,1227);
 assert.equal((await F.generateRecurrences(db,actor,'2002-03-31')).inserted,0);
 const rows=(await pg.query("SELECT original_due::text AS due FROM finance_obligations WHERE source_type='recurrence' AND source_id LIKE $1 ORDER BY original_due",[schedule.id+':%'])).rows;
 assert.equal(rows.length,1227);assert.equal(rows[1].due,'1900-02-28');assert.equal(rows.at(-1).due,'2002-03-31');
});
test('repeat month ends stay anchored to the first date, including leap years and a mid-month stop',async()=>{
 const schedule=await F.createRecurrence(db,actor,{label:'Synthetic leap year',direction:'payment',amountPaise:null,cadence:'usage_monthly',date:'2024-01-31',endsOn:'2024-03-15',ownerId:actor.id,category:'Cloud hosting',allocation:'shared'});
 await F.generateRecurrences(db,actor,'2024-03-31');
 const rows=(await pg.query("SELECT original_due::text AS due,amount_paise FROM finance_obligations WHERE source_type='recurrence' AND source_id LIKE $1 ORDER BY original_due",[schedule.id+':%'])).rows;
 assert.deepEqual(rows,[{due:'2024-01-31',amount_paise:null},{due:'2024-02-29',amount_paise:null}]);
});
