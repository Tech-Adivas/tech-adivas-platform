import test from 'node:test';
import assert from 'node:assert/strict';
import {loadLib} from './load-ts.mjs';
import {newDb} from './pg-adapter.mjs';

const load = await loadLib(['rbac', 'catalogue', 'taxonomy', 'recommend', 'entitlements']);
const rbac = await load('rbac'), R = await load('recommend'), T = await load('taxonomy'), En = await load('entitlements');
const {db, pg} = await newDb();
const denied = (p, status) => assert.rejects(p, e => e instanceof rbac.Denied && (status === undefined || e.status === status));
const rules = async () => R.listRules(db);
const rank = l => T.levels.find(x => x.id === l).rank;
const regular = T.publicCourses.filter(c => !['junior', 'corporate'].includes(c.programType));
const mk = async (id, role) => db.prepare('INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role) VALUES(?,?,?,?,?,?,?,?,?)').bind(id, id, id + '@x.test', '9000000000', 'p', 'h', 's', 1, role).run();
for (const [id, role] of [['l1', 'learner'], ['l2', 'learner'], ['ia', 'institute_admin'], ['t1', 'trainer']]) await mk(id, role);
const as = (id, role) => ({id, role});
for (const c of T.courses) await db.prepare('INSERT INTO courses(id,title,category,summary,duration,fee,weeks,active) VALUES(?,?,?,?,?,?,?,1) ON CONFLICT DO NOTHING').bind(c.id, c.title, c.subject, 'x', '1', 0, c.weeks).run();

test('a newcomer with no history is offered only foundation or beginner courses, with an honest reason', async () => {
  const list = R.recommend(await rules(), {enrolled: [], completed: [], interests: [], strongSubjects: []});
  assert.ok(list.length > 0 && list.length <= 3);
  for (const r of list) { assert.ok(r.level === 'Beginner'); assert.deepEqual(r.reasons, ['A good place to start']); assert.equal(r.personalised, false); }
  assert.equal(new Set(list.map(r => r.subject)).size, list.length, 'varied subjects');
  assert.ok(!JSON.stringify(list).match(/fee|price|₹/i), 'no money in recommendations');
});

test('the next level in a subject outranks other suggestions, and explains why', async () => {
  const base = regular.find(c => rank(c.level) === 2 && regular.some(d => d.subject === c.subject && rank(d.level) === 3));
  const list = R.recommend(await rules(), {enrolled: [base.id], completed: [], interests: [], strongSubjects: []});
  assert.equal(T.courses.find(c => c.id === list[0].id).subject, base.subject);
  assert.equal(list[0].level, 'Intermediate'); assert.match(list[0].reasons[0], /Next step after your/);
  assert.ok(!list.some(r => r.id === base.id), 'never suggests a course already taken');
});

test('prerequisite guard: nothing more than one level above what the learner already studies', async () => {
  const base = regular.find(c => c.level === 'beginner');
  const list = R.recommend(await rules(), {enrolled: [base.id], completed: [], interests: T.subjects.map(s => s.id), strongSubjects: []}, T.courses);
  for (const r of list) assert.ok(rank(T.levels.find(l => l.label === r.level).id) <= rank(base.level) + 1, r.title + ' is too advanced');
});

test('interests, strength and disabled rules change the outcome; unavailable courses never appear', async () => {
  const rs = await rules(), interest = T.subjects.find(s => regular.some(c => c.subject === s.id && rank(c.level) <= 2)).id;
  const withInterest = R.recommend(rs, {enrolled: [], completed: [], interests: [interest], strongSubjects: []});
  assert.equal(T.courses.find(c => c.id === withInterest[0].id).subject, interest); assert.match(withInterest[0].reasons.join(' '), /interested in/); assert.equal(withInterest[0].personalised, true);
  const off = rs.map(r => r.key === 'interest_match' ? {...r, enabled: 0} : r);
  assert.ok(!R.recommend(off, {enrolled: [], completed: [], interests: [interest], strongSubjects: []}).some(r => r.reasons.some(x => /interested in/.test(x))));
  const allOff = rs.map(r => ({...r, enabled: 0}));
  assert.deepEqual(R.recommend(allOff, {enrolled: [], completed: [], interests: [interest], strongSubjects: []}), []);
  const none = R.recommend(rs, {enrolled: [], completed: [], interests: [], strongSubjects: []}, T.courses, () => false);
  assert.deepEqual(none, [], 'unpublished courses are never suggested');
  assert.ok(!R.recommend(rs, {enrolled: [], completed: [], interests: [], strongSubjects: []}).some(r => /Junior|Corporate/i.test(T.courses.find(c => c.id === r.id).programType)));
});

test('a learner sets interests, and the signals read their own enrolments and released results only', async () => {
  await denied(R.setInterests(db, null, ['programming']), 403);
  await denied(R.setInterests(db, as('t1', 'trainer'), ['programming']), 403);
  await denied(R.setInterests(db, as('l1', 'learner'), ['nonsense']), 400);
  await denied(R.setInterests(db, as('l1', 'learner'), T.subjects.slice(0, 6).map(s => s.id)), 400);
  await denied(R.setInterests(db, as('l1', 'learner'), 'programming'), 400);
  await R.setInterests(db, as('l1', 'learner'), ['programming', 'ai-data', 'programming']);
  assert.deepEqual((await R.signalsFor(db, 'l1')).interests.sort(), ['ai-data', 'programming']);
  assert.deepEqual((await R.signalsFor(db, 'l2')).interests, [], 'another learner is unaffected');
  const c = regular.find(x => x.subject === 'programming');
  await db.prepare('INSERT INTO enrolments(student_id,course_id,starts,active) VALUES(?,?,?,1)').bind('l1', c.id, 1).run();
  const out = await R.myRecommendations(db, as('l1', 'learner'), () => true);
  assert.ok(!out.recommendations.some(r => r.id === c.id)); assert.ok(out.personalised);
  await denied(R.myRecommendations(db, as('ia', 'institute_admin'), () => true), 403);
  const none = await R.myRecommendations(db, as('l2', 'learner'), () => false);
  assert.deepEqual(none.recommendations, []);
});

test('only authorised staff change the rules, with validation and an audit trail', async () => {
  for (const a of [null, as('l1', 'learner'), as('t1', 'trainer')]) await denied(R.updateRule(db, a, 'interest_match', 20, true), 403);
  await denied(R.updateRule(db, as('ia', 'institute_admin'), 'nope', 20, true), 404);
  for (const w of [-1, 101, 1.5, '20', null]) await denied(R.updateRule(db, as('ia', 'institute_admin'), 'interest_match', w, true), 400);
  await denied(R.updateRule(db, as('ia', 'institute_admin'), 'max_results', 0, true), 400);
  await denied(R.updateRule(db, as('ia', 'institute_admin'), 'interest_match', 20, 'yes'), 400);
  await R.updateRule(db, as('ia', 'institute_admin'), 'max_results', 1, true);
  assert.equal(R.recommend(await rules(), {enrolled: [], completed: [], interests: [], strongSubjects: []}).length, 1);
  assert.equal((await pg.query("SELECT count(*)::int AS n FROM audit WHERE action='recommendation-rule'")).rows[0].n, 1);
  await R.updateRule(db, as('ia', 'institute_admin'), 'max_results', 3, true);
});

test('unlimited practice is allowed only for daily practice; graded quizzes keep their limits', async () => {
  const ok = async (kind, max) => pg.query("INSERT INTO quizzes(id,course_id,title,kind,duration_minutes,max_attempts,pool_size,created_by,created) VALUES(gen_random_uuid()::text,$1,'t',$2,10,$3,5,'ia',1)", [regular[0].id, kind, max]);
  await ok('daily_practice', 0);
  await assert.rejects(ok('final', 0)); await assert.rejects(ok('weekly', 0)); await assert.rejects(ok('daily_practice', 11));
});

test('entitlements: enrolment gives access, a trial or grant can too, expired or paused ones do not; only admins grant', async () => {
  const c = regular[1].id, now = Date.now();
  assert.deepEqual(await En.hasAccess(db, 'l2', c), {ok: false, source: null});
  await denied(En.grantEntitlement(db, as('t1', 'trainer'), 'l2', c, 'trial'), 403);
  await denied(En.grantEntitlement(db, as('ia', 'institute_admin'), 'l2', c, 'enrolment'), 400);
  await denied(En.grantEntitlement(db, as('ia', 'institute_admin'), 'l2', c, 'trial', now - 5), 400);
  await denied(En.grantEntitlement(db, as('ia', 'institute_admin'), 'nobody', c, 'trial'), 404);
  const g = await En.grantEntitlement(db, as('ia', 'institute_admin'), 'l2', c, 'trial', now + 86_400_000);
  assert.deepEqual(await En.hasAccess(db, 'l2', c), {ok: true, source: 'trial'});
  assert.equal((await En.hasAccess(db, 'l2', c, now + 2 * 86_400_000)).ok, false, 'expired');
  await pg.query("UPDATE entitlements SET status='paused' WHERE id=$1", [g.id]);
  assert.equal((await En.hasAccess(db, 'l2', c)).ok, false, 'paused');
  assert.equal((await En.hasAccess(db, 'l1', regular.find(x => x.subject === 'programming').id)).source, 'enrolment');
});
