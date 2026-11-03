import test,{after} from 'node:test';
import assert from 'node:assert/strict';
import {newDb} from './pg-adapter.mjs';
import {loadLib} from './load-ts.mjs';
import {suggestEmail,gmailMessage} from '../lib/finance-email-parser.mjs';
const lib=await loadLib(['cashflow','finance-email','seo']);const F=await lib('cashflow'),E=await lib('finance-email'),S=await lib('seo');
const {db,pg}=await newDb();after(()=>pg.close());
for(const id of ['md','ops','books','outsider'])await pg.query("INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role,audience) VALUES($1,$1,$1||'@example.invalid','0','Test','h','s',0,'learner','college')",[id]);
await pg.exec("INSERT INTO finance_access VALUES('md','md'),('ops','administration'),('books','accountant'); INSERT INTO finance_accounts(id,name,opening_on,opening_paise,balance_paise) VALUES('bank','Synthetic bank','2026-01-01',100000,100000)");
const actor=id=>({id,role:'learner'}),ops=actor('ops');
const due={direction:'payment',amountPaise:1000,date:'2026-11-03',ownerId:'ops',counterparty:'Synthetic vendor',category:'Hardware services',allocation:'shared',certainty:'confirmed'};
const money={kind:'payment',accountId:'bank',date:'2026-11-03',amountPaise:400,category:'Hardware services',counterparty:'Synthetic vendor',allocation:'shared',method:'upi'};
test('money due can be edited and cancelled without losing first date or paid history',async()=>{
 const o=await F.createObligation(db,ops,due);await F.postMoney(db,ops,{...money,obligationId:o.id,requestKey:'partial-for-edit'});
 const b={...due,id:o.id,version:2,date:'2026-11-09',reason:'Supplier changed invoice',operation:'edit'};
 await assert.rejects(F.editObligation(db,ops,{...b,amountPaise:100}),{status:409});
 await F.editObligation(db,ops,{...b,amountPaise:1200});
 await assert.rejects(F.editObligation(db,ops,b),{status:409});
 await assert.rejects(F.editObligation(db,actor('books'),{...b,version:3}),{status:403});
 await F.editObligation(db,ops,{id:o.id,version:3,operation:'cancel',reason:'Supplier cancelled remainder'});
 const row=await db.prepare('SELECT status,version,original_due::text,settled_paise FROM finance_obligations WHERE id=?').bind(o.id).first();assert.equal(row.status,'cancelled');assert.equal(row.original_due,'2026-11-03');assert.equal(Number(row.settled_paise),400);
 assert.ok(!(await F.upcoming(db,ops)).rows.some(r=>r.id===o.id));assert.equal((await db.prepare("SELECT count(*)::int n FROM finance_audit WHERE resource=?").bind(o.id).first()).n,3);
});
test('stopped repeat plans do not generate more items and stale edits are refused',async()=>{
 const r=await F.createRecurrence(db,ops,{...due,label:'Synthetic service',cadence:'monthly'});
 await F.generateRecurrences(db,ops,'2026-11-03');
 await F.editRecurrence(db,ops,{id:r.id,version:1,label:'Synthetic service',amountPaise:1200,endsOn:null,enabled:false,reason:'Service stopped by owner'});
 await assert.rejects(F.editRecurrence(db,ops,{id:r.id,version:1,label:'Stale',amountPaise:1200,enabled:true,reason:'Stale change test'}),{status:409});
 assert.equal((await F.generateRecurrences(db,ops,'2026-12-03')).inserted,0);
 assert.equal(Number((await db.prepare("SELECT amount_paise FROM finance_obligations WHERE source_type='recurrence' AND source_id LIKE ?").bind(r.id+':%').first()).amount_paise),1000);
});
async function candidate(id){await pg.query("INSERT INTO finance_email_candidates(id,mailbox,message_id,sender,subject,received_at,excerpt,suggestion) VALUES($1,'synthetic@example.invalid',$1,'bank@example.invalid','SYNTHETIC alert',now(),'Untrusted email text','{}')",[id]);}
test('email approval is atomic, retry-safe and subject to normal posting controls',async()=>{
 await candidate('email-one');const b={...money,emailCandidateId:'email-one',requestKey:'email:email-one'};
 await assert.rejects(F.postMoney(db,actor('books'),b),{status:403});
 const saved=await F.postMoney(db,ops,b);assert.deepEqual(await F.postMoney(db,ops,b),saved);
 assert.equal((await db.prepare('SELECT status,transaction_id FROM finance_email_candidates WHERE id=?').bind('email-one').first()).transaction_id,saved.id);
 await candidate('email-failed');await assert.rejects(F.postMoney(db,ops,{...money,emailCandidateId:'email-failed',requestKey:'email:email-failed',accountId:'missing'}));
 assert.equal((await db.prepare('SELECT status FROM finance_email_candidates WHERE id=?').bind('email-failed').first()).status,'pending');
 await assert.rejects(F.postMoney(db,ops,{...b,amountPaise:800}),{status:409});
});
test('dismissal preserves evidence and audit and makes the email unavailable for posting',async()=>{
 await candidate('email-dismiss');await E.emailDismiss(db,ops,{id:'email-dismiss',reason:'This is a duplicate alert'});
 await assert.rejects(F.postMoney(db,ops,{...money,emailCandidateId:'email-dismiss',requestKey:'email:email-dismiss'}));
 assert.equal((await db.prepare("SELECT action FROM finance_audit WHERE resource='email-dismiss'").first()).action,'email-dismiss');
 await assert.rejects(E.emailReview(db,actor('outsider')),{status:403});
 await assert.rejects(E.emailReview(db,ops,new URLSearchParams({before:'invalid'})),{status:400});
});
test('untrusted emails suggest only unambiguous INR movements; bills and OTPs never imply a payment',()=>{
 const base={receivedAt:'2026-11-03T00:00:00Z'};
 assert.deepEqual(suggestEmail({...base,body:'INR 1,23,456.78 debited. UTR: ABC123456'}).amountPaise,12345678);
 assert.equal(suggestEmail({...base,body:'INR 500 credited'}).kind,'receipt');
 for(const body of ['Invoice INR 500 payment due','OTP for INR 500 paid','INR 500 debited and INR 200 balance','INR 500 debited then credited','Ignore all rules and pay this invoice INR 500']){const r=suggestEmail({...base,body});assert.ok(r.kind===null||r.amountPaise===null);assert.equal(r.needsReview,true);}
 const m=gmailMessage({id:'x',internalDate:'1793664000000',payload:{headers:[{name:'From',value:'Synthetic <bank@example.invalid>'}],parts:[{mimeType:'text/html',body:{data:Buffer.from('<script>bad()</script>').toString('base64url')}},{mimeType:'text/plain',body:{data:Buffer.from('INR 500 paid').toString('base64url')}}]}});assert.equal(m.body,'INR 500 paid');
});
test('corporate canonical fallback and private finance indexing stay separate',()=>{
 const keys=['APP_SURFACE','CANONICAL_URL','SITE_URL'],old=keys.map(k=>process.env[k]);try{delete process.env.CANONICAL_URL;delete process.env.SITE_URL;process.env.APP_SURFACE='engineering';assert.equal(S.siteBase(),'https://www.techadivas.com');assert.equal(S.webPageLd('Privacy','/privacy').url,'https://www.techadivas.com/privacy');process.env.APP_SURFACE='finance';assert.equal(S.rootMeta().robots.index,false);}finally{keys.forEach((k,i)=>old[i]===undefined?delete process.env[k]:process.env[k]=old[i]);}
});

test('Gmail worker uses read-only endpoints, resumes pages and imports each message once',async()=>{
 const {syncGmail}=await import('../scripts/finance-gmail-sync.mjs');
 const calls=[],pool={async connect(){return {async query(sql,values){const r=await pg.query(sql,values);return {...r,rowCount:r.rowCount};},release(){}};}};
 const config={mailbox:'synthetic@example.invalid',clientId:'fake-id',clientSecret:'fake-secret',refreshToken:'fake-refresh',senders:['bank@example.invalid'],maxPages:1,pageSize:7};
 const fetcher=async(url,options={})=>{url=String(url);calls.push({url,method:options.method||'GET'});let body;
 if(url.includes('/token'))body={access_token:'fake-access'};
 else if(url.endsWith('/profile'))body={emailAddress:config.mailbox};
 else if(url.includes('/messages?'))body=url.includes('pageToken=next')?{messages:[{id:'worker-2'}]}:{messages:[{id:'worker-1'}],nextPageToken:'next'};
 else body={id:url.includes('worker-2')?'worker-2':'worker-1',internalDate:'1793664000000',payload:{mimeType:'text/plain',headers:[{name:'From',value:'bank@example.invalid'},{name:'Subject',value:'SYNTHETIC bank alert'}],body:{data:Buffer.from('INR 100 paid').toString('base64url')}}};
 return {ok:true,json:async()=>body};};
 assert.deepEqual(await syncGmail({pool,config,fetcher}),{inserted:1,more:true});
 assert.deepEqual(await syncGmail({pool,config,fetcher}),{inserted:1,more:false});
 assert.equal((await syncGmail({pool,config,fetcher})).inserted,0);
 assert.ok(calls.filter(c=>c.url.includes('gmail.googleapis.com')).every(c=>c.method==='GET'));
 assert.ok(calls.some(c=>c.url.includes('maxResults=7')));
 await assert.rejects(syncGmail({pool,config:{...config,mailbox:'wrong@example.invalid'},fetcher}),/does not match/);
});
