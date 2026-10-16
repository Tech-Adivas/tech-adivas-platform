import test from 'node:test';
import assert from 'node:assert/strict';
import {loadLib} from './load-ts.mjs';
import {newDb} from './pg-adapter.mjs';

const load = await loadLib(['rbac', 'mailer', 'site', 'outbox', 'validate', 'invalid', 'enquiry', 'readiness']);
const R = await load('readiness'), E = await load('enquiry');
const all = n => Object.fromEntries(R.questions.map(q => [q.id, n]));

test('twelve questions across four dimensions, each with four distinct options', () => {
  assert.equal(R.questions.length, 12);
  for (const d of R.dims) assert.equal(R.questions.filter(q => q.dim === d.id).length, 3);
  for (const q of R.questions) { assert.equal(q.options.length, 4); assert.equal(new Set(q.options).size, 4); }
  assert.equal(new Set(R.questions.map(q => q.id)).size, 12);
});

test('scores and bands follow the answers; junk is ignored and never raises a score', () => {
  assert.equal(R.score(all(0)).band, 'Foundational'); assert.equal(R.score(all(0)).total, 0);
  assert.equal(R.score(all(1)).band, 'Developing'); assert.equal(R.score(all(2)).band, 'Established'); assert.equal(R.score(all(3)).band, 'Advanced'); assert.equal(R.score(all(3)).total, 36);
  const junk = R.score({q1: 99, q2: -4, q3: 'x', q4: 1.5, q5: null}); assert.equal(junk.total, 0); assert.equal(junk.complete, false); assert.equal(junk.answered, 0);
  const weak = R.score({...all(3), q10: 0, q11: 0, q12: 0});
  assert.equal(weak.focus[0].dim.id, 'governance', 'the weakest dimension is the first focus');
  assert.equal(weak.per.find(p => p.dim.id === 'governance').band, 'Foundational');
});

test('the lead summary and signal are short, free of fees and fit the enquiry limits', () => {
  const r = R.score(all(2)), sig = R.signalFor(r, 'Within 3 months'), sum = R.summaryFor(r, {company: 'Acme', role: 'Technology or IT leader', timeline: 'Within 3 months'});
  assert.ok(sig.length <= 80 && /Established/.test(sig)); assert.ok(sum.length <= 1800 && /Suggested focus/.test(sum)); assert.ok(!/₹|fee|price/i.test(sum));
});

test('a readiness enquiry is saved with its signal in the staff notification and a copy of the summary for the visitor', async () => {
  const {db, pg} = await newDb(); await pg.exec('DELETE FROM email_outbox; DELETE FROM enquiries');
  const r = R.score(all(1)), ctx = {company: 'Acme Ltd', role: 'Operations or finance leader', timeline: '3 to 6 months'};
  const out = await E.saveEnquiry(db, {name: 'Priya Rao', email: 'priya@acme.test', phone: '9876543210', interest: 'Readiness assessment', signal: R.signalFor(r, ctx.timeline) + '<script>', message: R.summaryFor(r, ctx)}, false);
  assert.equal(out.ok, true);
  const rows = (await pg.query('SELECT kind,subject,body FROM email_outbox ORDER BY kind')).rows, confirm = rows.find(x => x.kind === 'enquiry-confirm'), staff = rows.find(x => x.kind === 'enquiry-staff');
  assert.match(staff.subject, /\[Readiness Developing 12\/36; timeline: 3 to 6 months/); assert.ok(!/[<>]/.test(staff.subject), 'the signal is sanitised');
  assert.match(staff.body, /Signal: Readiness/); assert.match(confirm.body, /summary you submitted/); assert.match(confirm.body, /Acme Ltd/);
  assert.equal((await pg.query("SELECT interest FROM enquiries")).rows[0].interest, 'Engineering: Readiness assessment');
});

test('representative answer patterns give sensible, stable results', async () => {
  const load2 = await (await import('./load-ts.mjs')).loadLib(['readiness']), R = await load2('readiness');
  const all = v => Object.fromEntries(R.questions.map(q => [q.id, v]));
  const lo = R.score(all(0)), hi = R.score(all(3)), mid = R.score(all(1));
  assert.equal(lo.band, 'Foundational'); assert.equal(hi.band, 'Advanced'); assert.equal(lo.total, 0); assert.equal(hi.total, hi.max);
  assert.ok(lo.complete && hi.complete && mid.total > lo.total && mid.total < hi.total);
  const skewed = R.score(Object.fromEntries(R.questions.map(q => [q.id, q.dim === R.dims[0].id ? 3 : 0])));
  assert.equal(skewed.focus.length, 2); assert.ok(skewed.focus.every(f => f.dim.id !== R.dims[0].id), 'the weakest dimensions are the focus, not the strongest');
  const partial = R.score({[R.questions[0].id]: 3});
  assert.equal(partial.complete, false); assert.equal(partial.answered, 1);
  assert.equal(R.score({[R.questions[0].id]: 9, [R.questions[1].id]: -1, [R.questions[2].id]: 'x'}).total, 0, 'out-of-range answers never raise a score');
  const summary = R.summaryFor(hi, {company: 'Acme', role: R.roles[0], timeline: R.timelines[0]});
  assert.ok(summary.length < 1500 && !/₹|\bfee\b|guarantee/i.test(summary), 'the summary has no fees or promises');
});
