// Teaching files (list, replace, delete) and erasure for people who only sent an enquiry.
import test from 'node:test';
import assert from 'node:assert/strict';
import {loadLib} from './load-ts.mjs';
import {newDb} from './pg-adapter.mjs';

const load = await loadLib(['rbac', 'mailer', 'notifications', 'grading', 'course-content', 'quiz', 'ops', 'learning', 'storage', 'scan', 'uploads', 'privacy', 'leads']);
const rbac = await load('rbac'), U = await load('uploads'), St = await load('storage'), PR = await load('privacy');
const {db, pg} = await newDb();
const users = {a1: 'admin', t1: 'trainer', t2: 'trainer', c1: 'counsellor', l1: 'learner'};
for (const [id, role] of Object.entries(users)) await db.prepare('INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role) VALUES(?,?,?,?,?,?,?,?,?)').bind(id, 'Name ' + id, id + '@x.in', '9000000000', 'Madurai', 'h', 's', 1, role).run();
await pg.exec("INSERT INTO courses(id,title,category,summary,duration,fee,weeks) VALUES ('c1','Course One','x','s','6w',0,6),('c2','Course Two','x','s','6w',0,6)");
await pg.exec("INSERT INTO teaching(staff_id,course_id) VALUES ('t1','c1'),('t2','c2')");
const as = id => ({id, role: users[id]});
const denied = (p, status) => assert.rejects(p, e => e instanceof rbac.Denied && (status === undefined || e.status === status), 'expected Denied' + (status ? ' ' + status : ''));
const pdf = (n = 100, c = 65) => ({name: 'sheet.pdf', bytes: new Uint8Array(Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.alloc(n, c)]))});

test('teaching files: list, replace in place (same id, new content), delete; trainers only for their own courses', async () => {
  const mem = new St.MemoryStorage();
  const up = await U.uploadCourseAsset(db, mem, as('t1'), 'c1', pdf(100, 65));
  assert.equal((await U.listCourseAssets(db, as('t1'), 'c1')).length, 1);
  await denied(U.listCourseAssets(db, as('t2'), 'c1'), 403); await denied(U.listCourseAssets(db, as('l1'), 'c1'), 403);
  const oldKey = (await pg.query('SELECT storage_key FROM files WHERE id=$1', [up.id])).rows[0].storage_key;
  await denied(U.replaceCourseAsset(db, mem, as('t2'), up.id, pdf(50, 66)), 403);                       // another course's trainer
  await denied(U.replaceCourseAsset(db, mem, as('l1'), up.id, pdf(50, 66)), 403);
  await denied(U.replaceCourseAsset(db, mem, as('t1'), up.id, {name: 'x.exe', bytes: new Uint8Array([77, 90])}), 400);   // type check still applies
  assert.ok(mem.objects.has(oldKey), 'a refused replacement keeps the old file');
  const r = await U.replaceCourseAsset(db, mem, as('t1'), up.id, pdf(60, 66));
  assert.equal(r.id, up.id); assert.equal(r.size, 9 + 60);
  const row = (await pg.query('SELECT * FROM files WHERE id=$1', [up.id])).rows[0];
  assert.notEqual(row.storage_key, oldKey); assert.ok(!mem.objects.has(oldKey), 'the old object is removed'); assert.ok(mem.objects.has(row.storage_key));
  assert.equal(mem.objects.size, 1);
  const open = await U.openFile(db, mem, as('t1'), up.id); assert.equal(open.bytes.length, 69, 'readers get the new content under the same id');
  await denied(U.deleteCourseAsset(db, mem, as('t2'), up.id), 403);
  assert.deepEqual(await U.deleteCourseAsset(db, mem, as('a1'), up.id, 5), {ok: true, objectRemoved: true});
  assert.equal(mem.objects.size, 0); assert.equal((await U.listCourseAssets(db, as('a1'), 'c1')).length, 0);
  await denied(U.openFile(db, mem, as('t1'), up.id), 404); await denied(U.deleteCourseAsset(db, mem, as('a1'), up.id), 404); await denied(U.replaceCourseAsset(db, mem, as('a1'), up.id, pdf()), 404);
  const log = (await pg.query("SELECT action FROM audit WHERE action LIKE 'course-asset-%' ORDER BY id")).rows.map(x => x.action);
  assert.ok(log.includes('course-asset-replace') && log.includes('course-asset-delete'), 'both actions are audited');
});

test('a storage failure during replace keeps the old file and its record', async () => {
  const mem = new St.MemoryStorage(), up = await U.uploadCourseAsset(db, mem, as('t1'), 'c1', pdf(80, 70));
  const put = mem.put.bind(mem); mem.put = async () => { throw new Error('disk full'); };
  await denied(U.replaceCourseAsset(db, mem, as('t1'), up.id, pdf(20, 71)), 503);
  mem.put = put;
  assert.equal((await U.openFile(db, mem, as('t1'), up.id)).bytes.length, 89);
  await denied(U.replaceCourseAsset(db, null, as('t1'), up.id, pdf()), 503);
});

test('enquiry-only erasure: counts first, then removes enquiry rows and e-mails and anonymises leads and notes; accounts are refused', async () => {
  const now = Date.now();
  await pg.exec(`INSERT INTO enquiries(id,name,email,phone,interest,message,created) VALUES ('e1','Asha','asha@example.com','+91 98765 43210','x','hello',${now}),('e2','Other','other@example.com','9123456780','x','hi',${now});
    INSERT INTO leads(id,enquiry_id,name,email,phone,phone_norm,message,status,created,updated) VALUES ('ld1','e1','Asha','asha@example.com','9876543210','9876543210','Call me','new',${now},${now}),('ld2',NULL,'Asha','','9876543210','9876543210','again','lost',${now},${now}),('ld3',NULL,'Other','other@example.com','9123456780','9123456780','hi','new',${now},${now});
    INSERT INTO lead_followups(id,lead_id,staff_id,note,created) VALUES ('n1','ld1','c1','She wants evening batches',${now});
    INSERT INTO email_outbox(id,kind,to_email,subject,body,created) VALUES ('m1','lead','asha@example.com','Thanks Asha','Hello Asha',${now}),('m2','lead','other@example.com','Thanks','Hello',${now});`);
  await denied(PR.previewEnquiryErasure(db, as('c1'), {email: 'asha@example.com'}), 403);               // needs the data-request permission
  await denied(PR.eraseEnquiryData(db, as('t1'), {email: 'asha@example.com'}), 403);
  await denied(PR.previewEnquiryErasure(db, as('a1'), {}), 400); await denied(PR.previewEnquiryErasure(db, as('a1'), {email: 'not-an-email'}), 400); await denied(PR.previewEnquiryErasure(db, as('a1'), {phone: '123'}), 400);
  await denied(PR.eraseEnquiryData(db, as('a1'), {email: 'l1@x.in'}), 409);                             // belongs to an account
  await denied(PR.eraseEnquiryData(db, as('a1'), {phone: '9000000000'}), 409);                            // the number belongs to an account holder
  await denied(PR.previewEnquiryErasure(db, as('a1'), {email: 'asha@example.com', phone: '9000000000'}), 409);
  await denied(PR.eraseEnquiryData(db, as('a1'), {email: 'nobody@example.com'}), 404);
  assert.deepEqual(await PR.previewEnquiryErasure(db, as('a1'), {email: 'asha@example.com', phone: '98765 43210'}), {leads: 2, enquiries: 1, emails: 1});
  assert.equal((await pg.query('SELECT count(*)::int n FROM enquiries')).rows[0].n, 2, 'a preview changes nothing');
  assert.deepEqual(await PR.eraseEnquiryData(db, as('a1'), {email: 'asha@example.com', phone: '98765 43210'}), {leads: 2, enquiries: 1, emails: 1});
  const q = async s => (await pg.query(s)).rows;
  assert.equal((await q("SELECT count(*)::int n FROM enquiries WHERE id='e1'"))[0].n, 0); assert.equal((await q("SELECT count(*)::int n FROM email_outbox WHERE id='m1'"))[0].n, 0);
  const leads = await q("SELECT * FROM leads WHERE id IN ('ld1','ld2') ORDER BY id");
  assert.ok(leads.every(l => l.name === 'Former contact' && l.email === '' && l.phone === '' && l.message === '' && l.status === 'lost' && l.enquiry_id === null && l.phone_norm.startsWith('erased-')));
  assert.equal((await q("SELECT note FROM lead_followups WHERE id='n1'"))[0].note, '[erased]');
  assert.equal((await q("SELECT count(*)::int n FROM enquiries WHERE id='e2'"))[0].n, 1, 'other people are untouched');
  assert.equal((await q("SELECT name FROM leads WHERE id='ld3'"))[0].name, 'Other'); assert.equal((await q("SELECT count(*)::int n FROM email_outbox WHERE id='m2'"))[0].n, 1);
  const audit = JSON.stringify(await q("SELECT * FROM audit WHERE action='enquiry-erasure'"));
  assert.ok(audit.includes('enquiry-erasure') && !audit.includes('asha') && !audit.includes('9876543210'), 'the audit trail holds no contact details');
  await denied(PR.eraseEnquiryData(db, as('a1'), {email: 'asha@example.com', phone: '98765 43210'}), 404);   // already erased
});
