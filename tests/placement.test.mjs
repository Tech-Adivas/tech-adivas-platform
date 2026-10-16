import test from 'node:test';
import assert from 'node:assert/strict';
import {loadLib} from './load-ts.mjs';
import {newDb} from './pg-adapter.mjs';

const load = await loadLib(['rbac', 'mailer', 'notifications', 'placement']);
const rbac = await load('rbac'), P = await load('placement');
const {db, pg} = await newDb();
const denied = (p, status) => assert.rejects(p, e => e instanceof rbac.Denied && (status === undefined || e.status === status));
const users = {l1: 'learner', l2: 'learner', l3: 'learner', t1: 'trainer', c1: 'counsellor', f1: 'finance_admin', ah: 'academic_head', ad: 'institute_admin', ad2: 'institute_admin'};
for (const [id, role] of Object.entries(users)) await db.prepare('INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role) VALUES(?,?,?,?,?,?,?,?,?)').bind(id, 'Name ' + id, id + '@x.test', '9' + id.length, 'p', 'h', 's', 1, role).run();
await pg.exec("INSERT INTO courses(id,title,category,summary,duration,fee,weeks) VALUES ('computer-basics','Computer Basics','x','s','6w',0,6),('dca','DCA','x','s','24w',0,24)");
await pg.exec("INSERT INTO enrolments(student_id,course_id,starts,active) VALUES ('l1','computer-basics',1,1),('l2','dca',1,1),('l3','computer-basics',1,1)");
const as = id => ({id, role: users[id]});
const now = Date.now(), DAY = 86400_000;
let emp, op;

test('only placement staff can manage; learners, trainers, counsellors and finance cannot', async () => {
  for (const u of ['l1', 't1', 'c1', 'f1']) { await denied(P.createEmployer(db, as(u), {name: 'Acme'}), 403); await denied(P.listEmployers(db, as(u)), 403); await denied(P.listOutcomes(db, as(u)), 403); }
  await denied(P.createEmployer(db, null, {name: 'Acme'}), 403);
  await denied(P.createEmployer(db, as('ah'), {name: 'A'}), 400);
  await denied(P.createEmployer(db, as('ah'), {name: 'Acme', website: 'http://acme.test'}), 400);
  await denied(P.createEmployer(db, as('ah'), {name: 'Acme', contactEmail: 'nope'}), 400);
  emp = (await P.createEmployer(db, as('ah'), {name: 'Acme Systems', website: 'https://acme.test', contactName: 'R Kumar', contactEmail: 'hr@acme.test'})).id;
  await denied(P.createEmployer(db, as('ad'), {name: 'ACME systems'}), 409);               // case-insensitive duplicate
});

test('an employer is only listed publicly after a second person approves it with evidence', async () => {
  assert.deepEqual((await P.publicSummary(db)).employers, []);
  await denied(P.approveListing(db, as('ad'), emp, 'signed MoU on file'), 409);             // not active yet
  await P.setEmployerStatus(db, as('ah'), emp, 'active');
  await denied(P.approveListing(db, as('ah'), emp, 'signed MoU on file'), 403);             // the creator cannot approve
  await denied(P.approveListing(db, as('ad'), emp, 'short'), 400);
  await denied(P.approveListing(db, as('t1'), emp, 'signed MoU on file'), 403);
  await assert.rejects(pg.exec(`UPDATE employers SET public_listing=1,listing_approved_by=created_by,listing_evidence='forged evidence text' WHERE id='${emp}'`), /employer_listing_check/);
  await P.approveListing(db, as('ad'), emp, 'signed MoU on file, 2026-09-01');
  assert.deepEqual((await P.publicSummary(db)).employers, [{name: 'Acme Systems', website: 'https://acme.test'}]);
  assert.ok(!JSON.stringify(await P.publicSummary(db)).includes('hr@acme.test'), 'contact details are never public');
  await P.setEmployerStatus(db, as('ah'), emp, 'inactive'); assert.deepEqual((await P.publicSummary(db)).employers, [], 'leaving active removes the listing');
  await P.setEmployerStatus(db, as('ah'), emp, 'active');
  assert.deepEqual((await P.publicSummary(db)).employers, [], 'and re-activating does not silently restore it');
});

test('openings need an active employer, a real future date and a source; only published ones are visible', async () => {
  const base = {employerId: emp, title: 'Junior Support Engineer', kind: 'job', location: 'Madurai', description: 'Help customers with their computers every day.', sourceNote: 'Email from HR dated 2026-10-01', applyBy: now + 10 * DAY};
  await denied(P.createOpportunity(db, as('l1'), base), 403);
  await denied(P.createOpportunity(db, as('ah'), {...base, kind: 'volunteer'}), 400);
  await denied(P.createOpportunity(db, as('ah'), {...base, applyBy: now - 1}), 400);
  await denied(P.createOpportunity(db, as('ah'), {...base, sourceNote: 'x'}), 400);
  await denied(P.createOpportunity(db, as('ah'), {...base, employerId: 'nope'}), 404);
  op = (await P.createOpportunity(db, as('ah'), {...base, courseIds: ['computer-basics']})).id;
  await P.saveProfile(db, as('l1'), {optedIn: true, headline: 'Learning support skills'});
  assert.equal((await P.browseOpportunities(db, as('l1'))).length, 0, 'drafts are invisible');
  await P.publishOpportunity(db, as('ah'), op);
  const seen = await P.browseOpportunities(db, as('l1'));
  assert.equal(seen.length, 1); assert.ok(!JSON.stringify(seen).match(/hr@acme|R Kumar|created_by|source/), 'no employer contact or internal notes');
  await denied(P.publishOpportunity(db, as('ah'), op), 409);
});

test('learners take part only by opting in, and only see openings for their courses', async () => {
  await denied(P.browseOpportunities(db, as('l3')), 409);                                   // not opted in
  await denied(P.apply(db, as('l3'), op, 'hello'), 409);
  await P.saveProfile(db, as('l2'), {optedIn: true});
  assert.equal((await P.browseOpportunities(db, as('l2'))).length, 0, 'dca learners are not eligible for a computer-basics opening');
  await denied(P.apply(db, as('l2'), op, 'hello'), 404);
  for (const u of ['t1', 'ah']) await denied(P.myApplications(db, as(u)), 403);
  await denied(P.saveProfile(db, as('l1'), {optedIn: 'yes'}), 400);
});

let appId;
test('applying, status changes and notifications follow the allowed flow', async () => {
  appId = (await P.apply(db, as('l1'), op, 'I would love to learn.')).id;
  await denied(P.apply(db, as('l1'), op, 'again'), 409);
  const staffNote = (await pg.query("SELECT user_id FROM notifications WHERE kind='placement.application'")).rows.map(r => r.user_id).sort();
  assert.deepEqual(staffNote, ['ad', 'ad2', 'ah'], 'placement staff are told, nobody else');
  const list = await P.listApplications(db, as('ah'), op); assert.equal(list[0].learner, 'Name l1'); assert.ok(!JSON.stringify(list).includes('l1@x.test'), 'staff see no contact details here');
  await denied(P.setApplicationStatus(db, as('l1'), appId, 'shortlisted'), 403);
  await denied(P.setApplicationStatus(db, as('ah'), appId, 'offered'), 409);                // cannot skip steps
  await denied(P.setApplicationStatus(db, as('ah'), appId, 'withdrawn'), 400);
  for (const st of ['shortlisted', 'interview', 'offered', 'joined']) await P.setApplicationStatus(db, as('ah'), appId, st);
  await denied(P.setApplicationStatus(db, as('ah'), appId, 'rejected'), 409);               // joined is final
  assert.ok((await pg.query("SELECT 1 FROM notifications WHERE user_id='l1' AND kind='placement.status'")).rows.length >= 4);
  await denied(P.withdrawApplication(db, as('l1'), appId), 404);                            // too late to withdraw
});

let outId;
test('a placement is public only when verified by a second person AND confirmed by the learner', async () => {
  const rec = {learnerId: 'l1', employerId: emp, roleTitle: 'Junior Support Engineer', kind: 'job', startDate: '2026-11-03', evidence: 'offer letter seen 2026-10-20', applicationId: appId};
  await denied(P.recordOutcome(db, as('l1'), rec), 403);
  await denied(P.recordOutcome(db, as('ah'), {...rec, startDate: 'soon'}), 400);
  await denied(P.recordOutcome(db, as('ah'), {...rec, evidence: 'ok'}), 400);
  await denied(P.recordOutcome(db, as('ah'), {...rec, learnerId: 'l2'}), 404);              // application belongs to someone else
  outId = (await P.recordOutcome(db, as('ah'), rec)).id;
  await denied(P.recordOutcome(db, as('ah'), rec), 409);
  const count = async () => (await pg.query('SELECT count(*)::int AS n FROM placement_outcomes WHERE verified_by IS NOT NULL AND learner_confirmed_at IS NOT NULL')).rows[0].n;
  await denied(P.verifyOutcome(db, as('ah'), outId), 403);                                  // the recorder cannot verify
  await assert.rejects(pg.exec(`UPDATE placement_outcomes SET verified_by=recorded_by WHERE id='${outId}'`), /outcome_verifier_check/);
  await P.verifyOutcome(db, as('ad'), outId);
  assert.equal(await count(), 0, 'verified but not confirmed does not count');
  await denied(P.confirmOutcome(db, as('l3'), outId), 404);                                  // not yours
  await P.confirmOutcome(db, as('l1'), outId);
  assert.equal(await count(), 1);
  await denied(P.disputeOutcome(db, as('l1'), outId), 404);                                  // confirmed records cannot be deleted by dispute
});

test('public figures stay hidden below the threshold, then show only totals and large-enough groups', async () => {
  let s = await P.publicSummary(db);
  assert.equal(s.figuresPublished, false); assert.ok(!('total' in s), 'not even the count is shown');
  for (let i = 0; i < 12; i++) {
    const id = `o${i}`;
    await pg.exec(`INSERT INTO placement_outcomes(id,user_id,employer_id,role_title,kind,start_date,evidence,recorded_by,verified_by,verified_at,learner_confirmed_at,created) VALUES ('${id}','l${(i % 3) + 1}','${emp}','Role ${i}','${i < 9 ? 'job' : 'internship'}','2026-12-01','evidence text here','ah','ad',1,1,1)`);
  }
  for (const i of [1, 2]) await pg.exec(`INSERT INTO placement_outcomes(id,user_id,employer_id,role_title,kind,start_date,evidence,recorded_by,verified_by,verified_at,learner_confirmed_at,created) VALUES ('ap${i}','l${i}','${emp}','Apprentice ${i}','apprenticeship','2026-12-01','evidence text here','ah','ad',1,1,1)`);
  await pg.exec(`INSERT INTO placement_outcomes(id,user_id,employer_id,role_title,kind,start_date,evidence,recorded_by,verified_by,verified_at,created) VALUES ('unconf','l1','${emp}','Unconfirmed','apprenticeship','2026-12-01','evidence text here','ah','ad',1,1)`);
  s = await P.publicSummary(db);
  assert.equal(s.figuresPublished, true); assert.equal(s.total, 15);
  assert.deepEqual(s.byKind.map(k => k.kind).sort(), ['internship', 'job'], 'groups under 3 are suppressed');
  assert.ok(!JSON.stringify(s).match(/percent|salary|rate|l1|Name/), 'no percentages, salaries or individuals');
});

test('opting out withdraws open applications; disputing an unconfirmed record removes it', async () => {
  await P.saveProfile(db, as('l3'), {optedIn: true});
  const o2 = (await P.createOpportunity(db, as('ah'), {employerId: emp, title: 'Intern', kind: 'internship', description: 'Learn on the job with our team.', sourceNote: 'Phone call logged 2026-10-02', applyBy: now + DAY})).id;
  await P.publishOpportunity(db, as('ah'), o2);
  const a = (await P.apply(db, as('l3'), o2, '')).id;
  await P.saveProfile(db, as('l3'), {optedIn: false});
  assert.equal((await P.myApplications(db, as('l3')))[0].status, 'withdrawn');
  await denied(P.browseOpportunities(db, as('l3')), 409);
  await P.saveProfile(db, as('l3'), {optedIn: true});
  await denied(P.apply(db, as('l3'), o2, ''), 409);                                          // already applied (withdrawn counts)
  const rec = (await P.recordOutcome(db, as('ah'), {learnerId: 'l3', employerId: emp, roleTitle: 'Wrong Person Role', kind: 'job', startDate: '2026-12-02', evidence: 'recorded in error maybe'})).id;
  await P.disputeOutcome(db, as('l3'), rec);
  assert.ok(!(await P.myOutcomes(db, as('l3'))).some(o => o.id === rec), 'the disputed record is gone');
  await P.closeOpportunity(db, as('ah'), o2);
  await P.setEmployerStatus(db, as('ah'), emp, 'inactive');
  assert.equal(Number((await pg.query("SELECT count(*)::int AS n FROM opportunities WHERE status<>'closed'")).rows[0].n), 0, 'deactivating an employer closes its openings');
});
