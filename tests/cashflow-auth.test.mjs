import test,{after} from 'node:test';
import assert from 'node:assert/strict';
import {newDb} from './pg-adapter.mjs';
import {loadLib} from './load-ts.mjs';
const {consumeLogin}=await (await loadLib(['cashflow-auth']))('cashflow-auth');
const {db,pg}=await newDb();after(()=>pg.close());
await pg.exec("INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role,audience,must_change) VALUES('user','Synthetic','s@example.invalid','0','Test','h','s',0,'finance_admin','college',0); INSERT INTO finance_access VALUES('user','administration')");
const now=Date.now();
async function seed(code,{mfa=1,expires=now+60000,last=now,active=1,verified=now}={}){await pg.query("UPDATE students SET active=$1 WHERE id='user'",[active]);await pg.query("INSERT INTO sessions(hash,student_id,expires,mfa_ok,last_seen,mfa_verified_at) VALUES($1,'user',$2,$3,$4,$5)",[code+'-source',expires,mfa,last,verified]);await pg.query('INSERT INTO finance_login_codes VALUES($1,$2,$3,$4)',[code,'state',code+'-source',now+60000]);}
test('single-use handoff creates a verified session and refuses replay',async()=>{await seed('valid');assert.ok(await consumeLogin(db,'valid','state','finance-session',now));assert.equal(await consumeLogin(db,'valid','state','replay',now),null);const s=await db.prepare("SELECT mfa_ok,student_id FROM sessions WHERE hash='finance-session'").first();assert.deepEqual(s,{mfa_ok:1,student_id:'user'});});
test('wrong browser state cannot consume the code',async()=>{await seed('state-test');assert.equal(await consumeLogin(db,'state-test','wrong','bad-state',now),null);assert.ok(await consumeLogin(db,'state-test','state','good-state',now));});
test('pending MFA, idle, expired and disabled source sessions fail closed',async()=>{for(const [code,opts] of [['mfa',{mfa:0}],['no-factor-proof',{verified:null}],['idle',{last:now-3600001}],['expired',{expires:now-1}],['disabled',{active:0}]]){await seed(code,opts);assert.equal(await consumeLogin(db,code,'state',code+'-finance',now),null);}});
test('a removed company grant prevents exchange even with a valid school session',async()=>{await seed('revoked');await pg.exec('DELETE FROM finance_access');assert.equal(await consumeLogin(db,'revoked','state','revoked-finance',now),null);});
