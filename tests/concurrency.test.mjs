import test from 'node:test';
import assert from 'node:assert/strict';
import {loadLib} from './load-ts.mjs';
import {newDb} from './pg-adapter.mjs';

// Conflicting edits are refused (409) instead of silently overwriting; per-IP rate-limit keys come only from the trusted proxy hop.
const load = await loadLib(['rbac', 'ops', 'leads', 'concurrency', 'network']);
const rbac = await load('rbac'), ops = await load('ops'), leads = await load('leads'), platform = await load('network');
const {db, pg} = await newDb();
const now = Date.now();
const users = {sa: 'super_admin', ah: 'academic_head', t1: 'trainer', c1: 'counsellor'};
for (const [id, role] of Object.entries(users)) await db.prepare('INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role) VALUES(?,?,?,?,?,?,?,?,?)').bind(id, 'Name ' + id, id + '@x.in', '9000000000', 'Madurai', 'h', 's', now, role).run();
await pg.exec("INSERT INTO courses(id,title,category,summary,duration,fee,weeks) VALUES ('c1','Course One','x','s','8w',0,8)");
const as = id => ({id, role: users[id]});
const conflict = p => assert.rejects(p, e => e instanceof rbac.Denied && e.status === 409 && /changed by someone else/.test(e.message));
const input = {code: 'B-ONE', courseId: 'c1', mode: 'online', trainerId: 't1', capacity: 10, startsOn: Date.UTC(2031, 0, 6)};

test('batches: the second of two editors working from the same version gets a conflict, not a silent overwrite', async () => {
  const id = (await ops.createBatch(db, as('sa'), input)).id;
  const seen = (await ops.trainerBatches(db, as('sa'))).find(b => b.id === id);
  assert.match(seen.version, /^[\w-]{16}$/);
  await ops.updateBatch(db, as('sa'), id, {...input, capacity: 12, base: seen.version});        // first editor saves
  await conflict(ops.updateBatch(db, as('ah'), id, {...input, capacity: 20, base: seen.version})); // second editor is stopped
  assert.equal(Number((await pg.query('SELECT capacity FROM batches WHERE id=$1', [id])).rows[0].capacity), 12);
  const fresh = (await ops.trainerBatches(db, as('sa'))).find(b => b.id === id);
  await ops.updateBatch(db, as('ah'), id, {...input, capacity: 20, base: fresh.version});        // after a reload it works
  await ops.updateBatch(db, as('ah'), id, {...input, capacity: 21});                              // callers without a version still work
});

test('leads: a status change made from an out-of-date list is refused', async () => {
  const id = 'L1';
  await pg.query("INSERT INTO leads(id,name,email,phone,source,status,owner_id,created,updated) VALUES($1,'Asha','a@x.in','9000000001','web','new','c1',$2,$2)", [id, now]);
  const v = (await leads.listLeads(db, as('c1'))).find(l => l.id === id).version;
  await leads.updateLead(db, as('sa'), id, {status: 'contacted', base: v});
  await conflict(leads.updateLead(db, as('c1'), id, {status: 'lost', base: v}));
  assert.equal((await pg.query('SELECT status FROM leads WHERE id=$1', [id])).rows[0].status, 'contacted');
});

test('networkKey: one shared bucket unless the proxy hop is configured; spoofed leading entries are ignored', () => {
  const req = xff => new Request('https://x.test/', {headers: xff ? {'x-forwarded-for': xff} : {}});
  const old = process.env.TRUSTED_PROXY_HOPS;
  try {
    delete process.env.TRUSTED_PROXY_HOPS;
    assert.equal(platform.networkKey(req('1.2.3.4, 34.1.1.1')), 'gateway');
    process.env.TRUSTED_PROXY_HOPS = '2';
    assert.equal(platform.networkKey(req('1.2.3.4, 34.1.1.1')), '1.2.3.4');
    assert.equal(platform.networkKey(req('6.6.6.6, 1.2.3.4, 34.1.1.1')), '1.2.3.4');      // a client-supplied first entry does not change the key
    assert.equal(platform.networkKey(req('2401:4900:1c2a:7f3e:aa:bb:cc:dd, 34.1.1.1')), '2401:4900:1c2a:7f3e::/64');
    assert.equal(platform.networkKey(req('34.1.1.1')), 'gateway');                          // too few hops: never guess
    assert.equal(platform.networkKey(req('not-an-ip, 34.1.1.1')), 'gateway');
  } finally { if (old === undefined) delete process.env.TRUSTED_PROXY_HOPS; else process.env.TRUSTED_PROXY_HOPS = old; }
});
