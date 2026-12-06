import test from 'node:test';
import assert from 'node:assert/strict';
import {loadLib} from './load-ts.mjs';
import {newDb} from './pg-adapter.mjs';

const load = await loadLib(['rbac', 'mailer', 'notifications', 'leads', 'followup-centre', 'crm']);
const rbac = await load('rbac'), fc = await load('followup-centre'), crm = await load('crm');
const {db, pg} = await newDb();
const H = 36e5, DAY = 24 * H, NOW = Date.UTC(2031, 5, 10, 6, 0);
const people = [['a1', 'admin'], ['c1', 'counsellor'], ['c2', 'counsellor'], ['m1', 'manager'], ['l1', 'learner'], ['t1', 'trainer']];
for (const [i, [id, role]] of people.entries()) await db.prepare('INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role,audience) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(id, id.toUpperCase(), id + '@x.in', '900000000' + i, 'x', 'h', 's', 1, role, 'college').run();
const as = id => ({id, role: Object.fromEntries(people)[id]});
const denied = (p, status) => assert.rejects(p, e => e instanceof rbac.Denied && (status === undefined || e.status === status));

let e1, e2, b1;
test('capture needs a name, accepts unknown fields and defaults a next action', async () => {
  await denied(fc.createEnquiry(db, as('l1'), {track: 'school', name: 'Asha'}, NOW), 403);
  await denied(fc.createEnquiry(db, as('m1'), {track: 'school', name: 'Asha'}, NOW), 403);   // oversight is read-only
  await denied(fc.createEnquiry(db, as('c1'), {track: 'school', name: 'A'}, NOW), 400);
  await denied(fc.createEnquiry(db, as('c1'), {track: 'school', name: 'Asha', phone: '12'}, NOW), 400);
  e1 = (await fc.createEnquiry(db, as('c1'), {track: 'school', name: 'Asha Devi', phone: '98765 43210', source: 'whatsapp', interest: 'Generative AI', requirement: 'Wants evening batch'}, NOW)).id;
  e2 = (await fc.createEnquiry(db, as('c2'), {track: 'school', name: 'Ravi'}, NOW)).id;       // nothing else known yet
  b1 = (await fc.createEnquiry(db, as('a1'), {track: 'business', name: 'Contact at Acme', organisation: 'Acme Ltd', ownerId: 'c1'}, NOW)).id;
  const r = await fc.getEnquiry(db, as('c2'), e2);
  assert.equal(r.enquiry.phone, ''); assert.equal(r.enquiry.nextAction, 'Make first contact'); assert.equal(r.enquiry.nextActionDue, NOW + 4 * H);
  assert.equal(r.followups.length, 1);
});
test('a phone number already open in the same track is flagged, not silently duplicated', async () => {
  await denied(fc.createEnquiry(db, as('c1'), {track: 'school', name: 'Asha again', phone: '9876543210'}, NOW), 409);
  await fc.createEnquiry(db, as('c1'), {track: 'school', name: 'Asha again', phone: '9876543210', allowDuplicate: true}, NOW);
  await fc.createEnquiry(db, as('c1'), {track: 'business', name: 'Same number, other track', phone: '9876543210'}, NOW);   // other track is fine
});
test('counsellors see only what they own or share; admins and oversight see all', async () => {
  const c1 = await fc.listEnquiries(db, as('c1'), {track: 'school', now: NOW}), c2 = await fc.listEnquiries(db, as('c2'), {track: 'school', now: NOW});
  assert.ok(c1.enquiries.every(e => e.ownerId === 'c1')); assert.deepEqual(c2.enquiries.map(e => e.name), ['Ravi']);
  await denied(fc.getEnquiry(db, as('c2'), e1), 404);
  assert.equal((await fc.listEnquiries(db, as('a1'), {track: 'school', now: NOW})).enquiries.length, 3);
  assert.equal((await fc.listEnquiries(db, as('m1'), {track: 'school', now: NOW})).canWrite, false);
  await denied(fc.listEnquiries(db, as('l1'), {track: 'school'}), 403);
  await denied(fc.listEnquiries(db, as('t1'), {track: 'school'}), 403);
});
test('overdue, today, no-next-step and stale views are computed from the dates', async () => {
  const later = NOW + 2 * DAY;
  let v = await fc.listEnquiries(db, as('a1'), {track: 'school', view: 'overdue', now: later});
  assert.equal(v.counts.overdue, 3);
  assert.equal((await fc.listEnquiries(db, as('a1'), {track: 'school', view: 'overdue', now: NOW + H})).enquiries.length, 0);
  assert.equal((await fc.listEnquiries(db, as('a1'), {track: 'school', view: 'stale', now: NOW + 6 * DAY})).enquiries.length, 3);
  assert.equal((await fc.listEnquiries(db, as('a1'), {track: 'school', view: 'no_next', now: NOW})).enquiries.length, 0);
});
test('completing a follow-up needs a result and sets the next one, or flags "no next step"', async () => {
  const fu = (await fc.getEnquiry(db, as('c1'), e1)).followups[0];
  await denied(fc.completeFollowup(db, as('c1'), fu.id, {result: ''}, NOW), 400);
  await denied(fc.completeFollowup(db, as('c2'), fu.id, {result: 'tried to call'}, NOW), 404);
  await fc.completeFollowup(db, as('c1'), fu.id, {result: 'Spoke to parent, wants a demo', next: {kind: 'whatsapp', due: NOW + DAY, note: 'Send demo slots'}}, NOW + H);
  let r = await fc.getEnquiry(db, as('c1'), e1);
  assert.equal(r.enquiry.nextActionDue, NOW + DAY); assert.equal(r.enquiry.nextAction, 'Send demo slots'); assert.equal(r.enquiry.lastContactAt, NOW + H);
  await denied(fc.completeFollowup(db, as('c1'), fu.id, {result: 'again'}, NOW), 409);
  const open = r.followups.find(f => !f.doneAt);
  await fc.completeFollowup(db, as('c1'), open.id, {result: 'Slots sent, waiting'}, NOW + 2 * H);       // no next one given
  r = await fc.getEnquiry(db, as('c1'), e1);
  assert.equal(r.enquiry.nextActionDue, null); assert.equal(r.enquiry.flags.noNext, true);
  assert.equal((await fc.listEnquiries(db, as('c1'), {track: 'school', view: 'no_next', now: NOW})).enquiries.length, 1);
});
test('stage moves need a next step, reasons for closing, and an administrator for confirmation or re-opening', async () => {
  await denied(fc.moveStage(db, as('c1'), e1, 'demo_booked', {}, NOW), 400);   // no next action date left
  await fc.moveStage(db, as('c1'), e1, 'demo_booked', {nextAction: 'Run demo', nextActionDue: NOW + 3 * DAY}, NOW);
  assert.equal((await fc.getEnquiry(db, as('c1'), e1)).enquiry.demoStatus, 'booked');
  await denied(fc.moveStage(db, as('c1'), e1, 'nonsense', {}, NOW), 400);
  await denied(fc.moveStage(db, as('c1'), e1, 'admitted', {}, NOW), 403);
  await denied(fc.moveStage(db, as('c1'), e1, 'lost', {}, NOW), 400);
  await denied(fc.moveStage(db, as('c1'), e1, 'lost', {reason: 'other', detail: ''}, NOW), 400);
  await denied(fc.moveStage(db, as('c1'), e1, 'business-stage', {}, NOW), 400);
  await fc.moveStage(db, as('c1'), e1, 'lost', {reason: 'timing'}, NOW);
  const r = await fc.getEnquiry(db, as('c1'), e1);
  assert.equal(r.enquiry.outcome, 'lost'); assert.equal(r.enquiry.nextActionDue, null); assert.equal(r.enquiry.flags.overdue, false);
  assert.ok(r.followups.every(f => f.doneAt));
  await denied(fc.moveStage(db, as('c1'), e1, 'contacted', {reason: 'Parent called back wanting to join', nextActionDue: NOW + DAY}, NOW), 403);
  await denied(fc.moveStage(db, as('a1'), e1, 'contacted', {nextActionDue: NOW + DAY}, NOW), 400);   // reason needed
  await fc.moveStage(db, as('a1'), e1, 'contacted', {reason: 'Parent called back wanting to join', nextActionDue: NOW + DAY, nextAction: 'Call parent'}, NOW);
  await fc.moveStage(db, as('a1'), e1, 'admitted', {}, NOW);
  assert.equal((await fc.getEnquiry(db, as('a1'), e1)).enquiry.outcome, 'won');
});
test('the business track has its own stages', async () => {
  await fc.moveStage(db, as('c1'), b1, 'proposal', {nextAction: 'Chase proposal', nextActionDue: NOW + 5 * DAY}, NOW);
  await denied(fc.moveStage(db, as('c1'), b1, 'demo_booked', {nextActionDue: NOW + DAY}, NOW), 400);
  await denied(fc.moveStage(db, as('c1'), b1, 'won', {}, NOW), 403);
});
test('handoff needs a note and an active counsellor, tells the new owner, and moves open follow-ups', async () => {
  await denied(fc.handoff(db, as('c1'), e2, 'c2', 'Please take over this one now', NOW), 404);   // not theirs to see
  await denied(fc.handoff(db, as('c2'), e2, 'c1', 'short', NOW), 400);
  await denied(fc.handoff(db, as('c2'), e2, 'l1', 'Please take over this one now', NOW), 400);
  await fc.handoff(db, as('c2'), e2, 'c1', 'Asked about weekend batches; call after 6pm', NOW);
  const r = await fc.getEnquiry(db, as('c1'), e2);
  assert.equal(r.enquiry.ownerId, 'c1'); assert.equal(r.enquiry.stage, 'handoff'); assert.ok(r.followups.every(f => f.assigneeId === 'c1'));
  assert.equal((await pg.query("SELECT 1 FROM notifications WHERE user_id='c1' AND kind='fc.handoff'")).rows.length, 1);
  await denied(fc.getEnquiry(db, as('c2'), e2), 404);                  // no longer visible to the previous owner
  await fc.setCoOwners(db, as('c1'), e2, ['c2'], NOW);
  assert.equal((await fc.getEnquiry(db, as('c2'), e2)).enquiry.name, 'Ravi');   // shared ownership
  await denied(fc.setCoOwners(db, as('c1'), e2, ['l1'], NOW), 400);
});
test('scheduled follow-ups, notes and snooze', async () => {
  const id = (await fc.createEnquiry(db, as('c1'), {track: 'school', name: 'Meena'}, NOW)).id;
  await fc.scheduleFollowup(db, as('c1'), id, {kind: 'call', due: NOW + 6 * H, note: 'Earlier call'}, NOW);
  assert.equal((await fc.getEnquiry(db, as('c1'), id)).enquiry.nextActionDue, NOW + 4 * H);   // earliest open one drives the next action
  await denied(fc.scheduleFollowup(db, as('c1'), id, {kind: 'call', due: 'not a date'}, NOW), 400);
  const f = (await fc.getEnquiry(db, as('c1'), id)).followups[0];
  await denied(fc.snoozeFollowup(db, as('c1'), f.id, NOW - H, NOW), 400);
  await fc.snoozeFollowup(db, as('c1'), f.id, NOW + 2 * DAY, NOW);
  assert.equal((await fc.getEnquiry(db, as('c1'), id)).enquiry.nextActionDue, NOW + 6 * H);
  await fc.addNote(db, as('c1'), id, 'Left a voicemail', true, NOW + H);
  assert.equal((await fc.getEnquiry(db, as('c1'), id)).enquiry.lastContactAt, NOW + H);
  await denied(fc.addNote(db, as('m1'), id, 'Oversight cannot write', false, NOW), 403);
});
test('dashboard and weekly review count what is there and invent nothing', async () => {
  const d = await fc.dashboard(db, as('a1'), 'school', NOW + 2 * DAY);
  assert.equal(d.outcomes.won, 1); assert.equal(d.outcomes.winRate, 100); assert.ok(d.headline.open >= 2);
  assert.equal(d.followups.onTimeRate === null || typeof d.followups.onTimeRate === 'number', true);
  const empty = await fc.dashboard(db, as('c2'), 'business', NOW);
  assert.equal(empty.headline.open, 0); assert.equal(empty.outcomes.winRate, null);
  const w = await fc.weeklyReview(db, as('a1'), 'school', NOW + 2 * DAY);
  assert.ok(w.overdue.length >= 1); assert.equal(w.closed[0].outcome, 'won');
  assert.equal(JSON.stringify(d).match(/fee|price|amount/i), null);
});
test('decision log is for administrators and append-only', async () => {
  await denied(fc.addDecision(db, as('c1'), {title: 'Stale rule', decision: 'Five days is stale for school enquiries'}, NOW), 403);
  await denied(fc.addDecision(db, as('a1'), {title: 'x', decision: 'too short'}, NOW), 400);
  await fc.addDecision(db, as('a1'), {track: 'school', title: 'Stale rule', decision: 'Five days without contact is stale for school enquiries', reason: 'Parents decide within a week'}, NOW);
  const l = await fc.listDecisions(db, as('c1'));
  assert.equal(l.decisions.length, 1); assert.equal(l.canAdd, false);
  assert.equal((await pg.query("SELECT count(*)::int n FROM information_schema.columns WHERE table_name LIKE 'fc\\_%' AND column_name ~ 'fee|price|amount'")).rows[0].n, 0);
});
test('import validates every row, lists problems, keeps legacy flags, and skips duplicates', async () => {
  const rows = [{Name: 'Kavya', Mobile: '+91 90000 11111', From: 'WhatsApp msg', Interest: 'AI', Stage: 'Contacted', Next: '15/06/2031'}, {Name: '', Mobile: '9000022222'}, {Name: 'Bad phone', Mobile: '123'},
    {Name: 'Kavya again', Mobile: '9000011111'}, {Name: 'Ravi in file', Mobile: '9000033333', Stage: 'Lost'}];
  const mapping = {name: 'Name', phone: 'Mobile', source: 'From', interest: 'Interest', stage: 'Stage', next_action_due: 'Next'};
  await denied(crm.importContacts(db, as('c1'), {track: 'school', rows, mapping}, NOW), 403);
  await denied(crm.importContacts(db, as('a1'), {track: 'school', rows, mapping: {}}, NOW), 400);
  const p = await crm.importContacts(db, as('a1'), {track: 'school', rows, mapping}, NOW);
  assert.equal(p.committed, false); assert.equal(p.willAdd, 2); assert.equal(p.skipped.length, 3);
  assert.equal((await pg.query("SELECT count(*)::int n FROM fc_enquiries WHERE legacy=1")).rows[0].n, 0);   // preview writes nothing
  const c = await crm.importContacts(db, as('a1'), {track: 'school', filename: 'old.csv', rows, mapping, commit: true}, NOW);
  assert.equal(c.committed, true);
  const k = (await pg.query("SELECT * FROM fc_enquiries WHERE name='Kavya'")).rows[0];
  assert.equal(k.legacy, 1); assert.equal(k.source, 'whatsapp'); assert.equal(k.stage, 'contacted'); assert.equal(k.phone, '9000011111');
  assert.equal(Number(k.next_action_due), Date.UTC(2031, 5, 15, 10, 0) - 19800000);
  assert.equal((await pg.query("SELECT outcome FROM fc_enquiries WHERE name='Ravi in file'")).rows[0].outcome, 'lost');
  const again = await crm.importContacts(db, as('a1'), {track: 'school', filename: 'old.csv', rows, mapping, commit: true}, NOW);
  assert.equal(again.willAdd, 0);                                       // second import adds nothing
});
test('website leads can be copied once, and reminders reach owners once', async () => {
  await pg.exec("INSERT INTO leads(id,name,email,phone,source,status,owner_id,created,updated) VALUES('ld1','Web Lead','w@x.in','9111122222','website','contacted','c1',1,1)");
  assert.equal((await crm.syncLeadsToCentre(db, NOW)).added, 1);
  assert.equal((await crm.syncLeadsToCentre(db, NOW)).added, 0);
  const r = await fc.followupReminders(db, NOW + 4 * H + 10 * 60_000);
  assert.ok(r.due >= 1); assert.equal((await fc.followupReminders(db, NOW + 4 * H + 11 * 60_000)).sent, 0);
});
