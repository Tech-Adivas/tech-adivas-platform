import test from 'node:test';
import assert from 'node:assert/strict';
import {loadLib} from './load-ts.mjs';
import {newDb} from './pg-adapter.mjs';

const load = await loadLib(['rbac', 'mailer', 'notifications', 'leads', 'followup-centre', 'crm', 'cutover']);
const rbac = await load('rbac'), fc = await load('followup-centre'), crm = await load('crm'), cut = await load('cutover');
const {db} = await newDb();
const people = [['a1', 'admin'], ['c1', 'counsellor']];
for (const [i, [id, role]] of people.entries()) await db.prepare('INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role,audience) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(id, id.toUpperCase(), id + '@x.in', '900000000' + i, 'x', 'h', 's', 1, role, 'college').run();
const as = id => ({id, role: Object.fromEntries(people)[id]});
const denied = (p, status) => assert.rejects(p, e => e instanceof rbac.Denied && (status === undefined || e.status === status));
const NOW = Date.UTC(2031, 5, 10, 6, 0);

test('after the move to the CRM the old Follow-up centre can be read but not changed, and rolls back by unsetting one variable', async () => {
  delete process.env.FOLLOWUP_MOVED_TO_CRM;
  const e = (await fc.createEnquiry(db, as('c1'), {track: 'school', name: 'Before The Move', phone: '9876500001'}, NOW)).id;
  assert.equal(cut.followupMoved(), false);
  process.env.FOLLOWUP_MOVED_TO_CRM = '1';
  try {
    assert.equal(cut.followupMoved(), true);
    const list = await fc.listEnquiries(db, as('a1'), {track: 'school', view: 'all', now: NOW});   // still readable
    assert.equal(list.enquiries.length, 1); assert.equal(list.canWrite, false); assert.equal(list.canAdmin, false);
    assert.equal((await fc.getEnquiry(db, as('a1'), e)).enquiry.name, 'Before The Move');
    for (const who of ['a1', 'c1']) {
      await denied(fc.createEnquiry(db, as(who), {track: 'school', name: 'After The Move'}, NOW), 403);
      await denied(fc.addNote(db, as(who), e, 'A note after the move', true, NOW), 403);
      await denied(fc.scheduleFollowup(db, as(who), e, {kind: 'call', due: NOW + 3_600_000}, NOW), 403);
      await denied(fc.updateEnquiry(db, as(who), e, {name: 'Renamed'}, NOW), 403);
    }
    await denied(crm.importContacts(db, as('a1'), {track: 'school', rows: [{n: 'X'}], mapping: {name: 'n'}}), 403);
    assert.deepEqual(await crm.syncLeadsToCentre(db, NOW), {added: 0, linked: 0, repeats: 0});         // new website leads are not copied into the old centre
    assert.deepEqual(await fc.followupReminders(db, NOW), {due: 0, overdueOwners: 0, sent: 0});        // the CRM sends the reminders now
  } finally { delete process.env.FOLLOWUP_MOVED_TO_CRM; }
  const back = await fc.createEnquiry(db, as('c1'), {track: 'school', name: 'After Rollback', phone: '9876500002'}, NOW);   // unset: everything works again
  assert.ok(back.id);
});
