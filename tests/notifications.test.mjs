import test from 'node:test';
import assert from 'node:assert/strict';
import {loadLib} from './load-ts.mjs';
import {newDb} from './pg-adapter.mjs';

const load = await loadLib(['rbac', 'mailer', 'notifications', 'fees', 'course-content', 'course-content-server', 'studio']);
const rbac = await load('rbac'), N = await load('notifications'), F = await load('fees'), S = await load('studio'), srv = await load('course-content-server');
const {db, pg} = await newDb();
const denied = (p, status) => assert.rejects(p, e => e instanceof rbac.Denied && (status === undefined || e.status === status));
const users = {t1: 'trainer', t2: 'trainer', ah: 'academic_head', ah2: 'academic_head', ad: 'super_admin', ad2: 'super_admin', ia: 'institute_admin', fin: 'finance_admin', l1: 'learner', off: 'academic_head', co: 'counsellor'};
for (const [id, role] of Object.entries(users)) await db.prepare('INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role,active) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(id, 'N ' + id, id + '@x.test', '9' + id.length, 'p', 'h', 's', 1, role, id === 'off' ? 0 : 1).run();
await pg.exec("INSERT INTO courses(id,title,category,summary,duration,fee,weeks) VALUES ('computer-basics','Computer Basics','x','s','6w',0,6),('dca','DCA','x','s','24w',0,24)");
await pg.exec("INSERT INTO teaching(staff_id,course_id) VALUES ('t1','computer-basics'),('t2','dca')");
const as = id => ({id, role: users[id]});
const ids = async (u) => (await N.myNotifications(db, as(u))).items;

test('recipients are chosen by permission and course scope, excluding the actor and inactive accounts', async () => {
  const r = await N.recipientsWith(db, 'content.approve', {exclude: ['ah']});
  assert.deepEqual([...r].sort(), ['ad', 'ad2', 'ah2', 'ia']);                      // not trainers (no approve), not 'off' (inactive), not the actor
  assert.deepEqual((await N.recipientsWith(db, 'assignments.review', {courseId: 'computer-basics'})).filter(x => x.startsWith('t')), ['t1']);
  assert.deepEqual((await N.recipientsWith(db, 'fees.approve', {exclude: ['ad']})).sort(), ['ad2', 'ah', 'ah2', 'fin']);   // super administrators, academic heads and finance approve fees; institute administrators do not
});

test('notify stores in-app notices, ignores duplicates and unsafe links, and never throws', async () => {
  assert.equal(await N.notify(db, ['l1', 'l1'], {kind: 't', title: 'Hello', link: '//evil.example/x', dedupeKey: 'k1'}), 1);
  assert.equal(await N.notify(db, ['l1'], {kind: 't', title: 'Hello again', dedupeKey: 'k1'}), 0, 'same dedupe key is not repeated');
  const [n] = await ids('l1'); assert.equal(n.link, '', 'an off-site link is dropped');
  assert.equal(await N.notify(db, ['no-such-user'], {kind: 't', title: 'x'}), 0, 'a failure does not propagate');
  assert.equal(await N.notify(db, ['l1'], {kind: 't', title: '   '}), 0);
});

test('you can only read and mark your own notifications', async () => {
  await N.notify(db, ['t1'], {kind: 't', title: 'For t1'});
  const mine = (await ids('t1'))[0];
  assert.equal((await N.markRead(db, as('l1'), mine.id)).updated, 0, "someone else's id changes nothing");
  assert.equal((await N.myNotifications(db, as('t1'))).unread, 1);
  assert.equal((await N.markRead(db, as('t1'), mine.id)).updated, 1);
  assert.equal(await N.unreadCount(db, as('t1')), 0);
  await denied(N.myNotifications(db, null), 403); await denied(N.markRead(db, null), 403);
  assert.ok(!(await ids('l1')).some(n => n.title === 'For t1'));
});

test('email carries only a title and a link, honours the preference, and retries failures a limited number of times', async () => {
  const sent = []; let ok = true;
  const send = async m => { sent.push(m); return ok; };
  await pg.exec("DELETE FROM notifications");
  await N.notify(db, ['l1'], {kind: 'assignment.reviewed', title: 'Your work was accepted', body: 'Score 97, great job on the secret project', link: '/learn/assignments'});
  process.env.PUBLIC_BASE_URL = 'https://adivas.example';
  ok = false;
  let r = await N.deliverPending(db, 50, Date.now(), send, true);
  assert.deepEqual(r, {sent: 0, failed: 1});
  ok = true;
  r = await N.deliverPending(db, 50, Date.now(), send, true);
  assert.deepEqual(r, {sent: 1, failed: 0});
  const m = sent.at(-1);
  assert.equal(m.to, 'l1@x.test'); assert.match(m.text, /https:\/\/adivas\.example\/learn\/assignments/);
  assert.ok(!/97|secret|great job/.test(m.subject + m.text), 'no details in email');
  assert.deepEqual(await N.deliverPending(db, 50, Date.now(), send, true), {sent: 0, failed: 0}, 'not sent twice');
  await N.setEmailPreference(db, as('l1'), false);
  await N.notify(db, ['l1'], {kind: 't', title: 'Quiet one'});
  assert.deepEqual(await N.deliverPending(db, 50, Date.now(), send, true), {sent: 0, failed: 0}, 'opted out');
  await denied(N.setEmailPreference(db, as('l1'), 'yes'), 400);
  await N.setEmailPreference(db, as('l1'), true);
  ok = false;
  for (let i = 0; i < 7; i++) await N.deliverPending(db, 50, Date.now(), send, true);
  const row = await db.prepare("SELECT email_attempts FROM notifications WHERE title='Quiet one'").first();
  assert.equal(Number(row.email_attempts), 5, 'gives up after 5 attempts');
  delete process.env.PUBLIC_BASE_URL;
});

test('with no mail provider configured nothing is emailed and nothing breaks', async () => {
  delete process.env.MAIL_PROVIDER;
  assert.deepEqual(await N.deliverPending(db, 10), {sent: 0, failed: 0});
  assert.equal((await N.myNotifications(db, as('l1'))).emailAvailable, false);
});

test('events: content review, fee proposals and decisions notify the right people only', async () => {
  await pg.exec('DELETE FROM notifications');
  const sources = [{title: 'Notes', url: 'https://example.org/n', checked: '2026-10-12'}];
  const d = await S.startDraft(db, as('t1'), 'computer-basics', id => srv.loadCourseContent(id));
  const v = await S.getVersion(db, as('t1'), d.id);
  await S.saveDraft(db, as('t1'), d.id, {body: v.body, changeSummary: 'Reworded the introduction', sources, expectedUpdated: v.updated});
  await S.submitForReview(db, as('t1'), d.id);
  assert.deepEqual((await ids('ah')).map(n => n.kind), ['content.review_requested']);
  assert.equal((await ids('t1')).length, 0, 'the author is not told about their own submission');
  assert.equal((await ids('t2')).length + (await ids('l1')).length + (await ids('fin')).length, 0);
  await S.reviewVersion(db, as('ah'), d.id, false, 'Please add worked examples to week two.');
  const back = (await ids('t1'))[0]; assert.equal(back.kind, 'content.reviewed'); assert.match(back.body, /worked examples/);
  await S.submitForReview(db, as('t1'), d.id);
  await S.reviewVersion(db, as('ah2'), d.id, true);
  await S.publishVersion(db, as('ad'), d.id);
  assert.ok((await ids('t1')).some(n => n.kind === 'content.published'));

  const p = await F.proposeFee(db, as('fin'), 'dca', 30000, 'Annual revision after cost review');
  assert.ok((await ids('ad')).some(n => n.kind === 'fee.proposal') && (await ids('ad2')).some(n => n.kind === 'fee.proposal'));
  assert.ok((await ids('ah')).some(n => n.kind === 'fee.proposal'), 'academic heads can approve fees, so are told');
  assert.ok(!(await ids('fin')).some(n => n.kind === 'fee.proposal'), 'the proposer is not told about their own proposal');
  assert.ok(!JSON.stringify(await ids('ad')).includes('30000'), 'amounts are never put in notifications');
  await F.decideFee(db, as('ad'), p.id, true);
  assert.ok((await ids('fin')).some(n => n.kind === 'fee.decided'));
});

test('review-due reminders go to publishers once per version', async () => {
  await pg.exec('DELETE FROM notifications');
  const later = Date.now() + 400 * 24 * 3600_000;
  assert.deepEqual(await N.notifyReviewsDue(db, later), {courses: 1});
  const once = (await ids('ah')).filter(n => n.kind === 'content.review_due').length;
  await N.notifyReviewsDue(db, later + 1000);
  assert.equal((await ids('ah')).filter(n => n.kind === 'content.review_due').length, once, 'not repeated');
  assert.equal(once, 1);
});

test('unread inbox filters before its limit and mark responses match remaining unread counts', async()=>{
  await db.prepare('DELETE FROM notifications WHERE user_id=?').bind('t2').run();
  for(let i=0;i<35;i++)await db.prepare('INSERT INTO notifications(id,user_id,kind,title,body,link,created,read_at) VALUES(?,?,?,?,?,?,?,?)').bind('inbox-read-'+i,'t2','test','Already read','','',100+i,0).run();
  await db.prepare('INSERT INTO notifications(id,user_id,kind,title,body,link,created) VALUES(?,?,?,?,?,?,?)').bind('inbox-old-unread','t2','test','Older unread','','',1).run();
  let inbox=await N.myNotifications(db,as('t2'),1);assert.equal(inbox.unread,1);assert.deepEqual(inbox.items.map(n=>n.id),['inbox-old-unread']);
  assert.deepEqual(await N.markRead(db,as('t2'),'inbox-old-unread'),{updated:1,unread:0});
  inbox=await N.myNotifications(db,as('t2'));assert.equal(inbox.items.length,0);assert.equal(inbox.unread,0);
  await N.notify(db,['t2'],{kind:'test',title:'New one'});await N.notify(db,['t2'],{kind:'test',title:'New two'});
  assert.deepEqual(await N.markRead(db,as('t2')),{updated:2,unread:0});assert.equal((await N.myNotifications(db,as('t2'))).items.length,0);
});


test('course page fees are for finance and super administrators only, even when other staff have quotation permission', async () => {
  await db.prepare('INSERT INTO course_fees(course_id,amount,updated_by,updated) VALUES(?,?,?,?) ON CONFLICT(course_id) DO UPDATE SET amount=EXCLUDED.amount').bind('dca',12900,'ad',Date.now()).run();
  await F.grantQuotePermission(db,as('ad'),'co');
  assert.equal((await F.quoteFee(db,as('co'),'dca')).amount,12900,'explicit internal quotation grant still works');
  for(const actor of [null,as('co'),as('ah'),as('l1'),as('ia')])assert.deepEqual(await F.staffFeeNotes(db,actor),{fees:[]});
  for(const id of ['ad','fin'])assert.ok((await F.staffFeeNotes(db,as(id))).fees.some(f=>f.course_id==='dca'&&f.amount===12900));
  await F.revokeQuotePermission(db,as('ad'),'co');
});
