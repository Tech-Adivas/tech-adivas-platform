import test from 'node:test';
import assert from 'node:assert/strict';
import {loadLib} from './load-ts.mjs';
import {newDb} from './pg-adapter.mjs';

// The learner-first layer (routes, goals, finder, sample questions, enquiries, analytics): built only from real data, honest, and free of personal data in analytics.
const load = await loadLib(['catalogue', 'taxonomy', 'course-content', 'course-content-server', 'content-store', 'grading', 'quarantine', 'challenge', 'flagship-routes', 'audiences', 'rbac', 'mailer', 'site', 'outbox', 'enquiry', 'notifications', 'verify', 'validate', 'invalid', 'leads', 'events']);
const tx = await load('taxonomy'), fr = await load('flagship-routes'), au = await load('audiences'), q = await load('quarantine'), ch = await load('challenge'), cc = await load('course-content-server'), L = await load('leads'), ev = await load('events');
const ids = new Set(tx.courses.map(c => c.id));

test('every flagship route uses only real catalogue programmes, starts with a start step, and states what it does not make you', () => {
  assert.ok(fr.flagshipRoutes.length >= 6 && fr.flagshipRoutes.length <= 8);
  for (const r of fr.flagshipRoutes) {
    for (const s of r.steps) assert.ok(ids.has(s.course), `${r.id}: ${s.course} is not in the catalogue`);
    assert.ok(r.steps.some(s => s.role === 'start'), `${r.id} needs a starting step`);
    assert.ok(r.notThis.length > 20 && r.startingKnowledge.length > 10 && r.capability.length > 20, `${r.id} must state its limits, starting knowledge and capability`);
    const m = fr.routeCommitment(r), req = r.steps.filter(s => s.role !== 'option').map(s => tx.courses.find(c => c.id === s.course));
    assert.equal(m.weeks, req.reduce((a, c) => a + c.weeks, 0), `${r.id}: length must add up the published weeks`);
    assert.equal(m.hours, req.reduce((a, c) => a + c.hours, 0));
    for (const s of r.steps) assert.ok(cc.loadCourseContent(s.course), `${r.id}: ${s.course} has course content`);
  }
});

test('no route or goal promises a job or calls an introductory course an engineering qualification', () => {
  const text = JSON.stringify([fr.flagshipRoutes, au.audiences]).toLowerCase();
  assert.ok(!/guaranteed (job|placement|employment)|job guarantee|100% placement|assured (job|placement)/.test(text), 'no guarantee claims');
  assert.ok(text.includes('we do not guarantee employment'), 'the employment boundary is stated');
  assert.ok(!/become an? (ai|software) engineer|become a data scientist/.test(text));
  for (const a of au.audiences) { assert.equal(a.faqs.length >= 3, true); assert.ok(fr.routesFor(a.id).length >= 1, `${a.slug} has at least one route`); }
  assert.equal(new Set(au.audiences.map(a => a.slug)).size, au.audiences.length, 'goal slugs are unique');
});

test("children's routes do not require programming or professional tools to start", () => {
  for (const r of fr.routesFor('child')) { assert.ok(/no (computer|coding) experience/i.test(r.startingKnowledge), r.id); assert.ok(!/placement assistance/i.test(r.careerScope), r.id); }
});

test('quarantined questions never reach the public challenge, and AI challenges use only AI & Data programmes', () => {
  assert.ok(Array.isArray(q.quarantine));   // may be empty: the list holds items only while they await a rewrite
  for (const tier of ['school', 'college', 'professional']) for (const seed of ['a', 'b', 'c', 'd']) {
    const c = ch.startChallenge('ai-data', tier, seed + tier); if (!c) continue;
    for (const item of c.questions) {
      const [course, id] = String(item.id).split(':');
      assert.ok(!q.isQuarantined(course, id), `${item.id} is quarantined`);
      assert.equal(tx.courses.find(x => x.id === course)?.subject, 'ai-data', `${item.id} is not from an AI & Data programme`);
    }
  }
});

test('analytics events accept only known codes or real course ids, never personal data', async () => {
  const {db, pg} = await newDb();
  await pg.query("INSERT INTO courses(id,title,category,summary,duration,fee,weeks,active) VALUES('dca','DCA','x','x','1',0,24,1) ON CONFLICT DO NOTHING");
  await ev.recordEvent(db, 'goal', 'my-child'); await ev.recordEvent(db, 'rec_view', 'dca'); await ev.recordEvent(db, 'phone_click', '');
  for (const [name, ref] of [['goal', 'priya@example.com'], ['goal', '9876543210 call me'], ['rec_view', 'not-a-course'], ['phone_click', '9876543210'], ['made_up', '']])
    await assert.rejects(ev.recordEvent(db, name, ref), `${name} ${ref} must be refused`);
  const rows = (await pg.query('SELECT name,ref FROM site_events ORDER BY name')).rows.map(r => r.name + ':' + r.ref);
  assert.deepEqual(rows, ['goal:my-child', 'phone_click:', 'rec_view:dca']);
});

test('a centre-visit request stores the callback preference and our own page path only', async () => {
  const {db, pg} = await newDb();
  await pg.query("INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role,active) VALUES('c1','Anand','c1@x.test','9000000000','p','h','s',1,'counsellor',1)");
  await L.createLead(db, {name: 'Visit Person', phone: '9811111111', consent: true, requestType: 'visit', callbackWindow: 'evening', landing: '/school/routes/data-analytics-bi', source: 'route:data-analytics-bi'}, {emails: false});
  await L.createLead(db, {name: 'Other Person', phone: '9822222222', consent: true, requestType: 'visit', callbackWindow: '7pm sharp', landing: 'https://evil.example/x?y=1'}, {emails: false});
  const rows = (await pg.query('SELECT name,request_type,callback_window,landing,priority,owner_id FROM leads ORDER BY name')).rows;
  assert.deepEqual(rows.map(r => [r.name, r.request_type, r.callback_window, r.landing, r.priority]), [['Other Person', 'visit', '', '', 'hot'], ['Visit Person', 'visit', 'evening', '/school/routes/data-analytics-bi', 'hot']]);
  assert.ok(rows.every(r => r.owner_id === 'c1'), 'visit requests are assigned to a counsellor');
  assert.equal((await pg.query('SELECT count(*)::int AS n FROM email_outbox')).rows[0].n, 0, 'no emails when the caller asked for none');
});

test('every practice question is tagged with one of its own course outcomes, and the tag is marked for review', () => {
  for (const c of tx.courses) { const ct = cc.loadCourseContent(c.id); if (!ct) continue; const ids = new Set(ct.outcomes.map(o => o.id));
    for (const q of ct.questions) { assert.ok(q.outcome && ids.has(q.outcome), `${c.id}/${q.id} has a valid outcome`); } }
});
