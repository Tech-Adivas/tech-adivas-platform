import test from 'node:test';
import assert from 'node:assert/strict';
import {loadLib} from './load-ts.mjs';

const V = await (await loadLib(['validate']))('validate');
const ok = (r, v) => { assert.equal(r.ok, true, JSON.stringify(r)); if (v !== undefined) assert.deepEqual(r.value, v); };
const no = (r, re) => { assert.equal(r.ok, false, 'expected a refusal but got ' + JSON.stringify(r)); if (re) assert.match(r.error, re); };

test('names: real names pass, including Tamil and initials; digits, markup and junk do not', () => {
  for (const n of ['Achappan Mahalingam', 'அச்சப்பன் மகாலிங்கம்', "Mary O'Neil", 'Anne-Marie', 'K. Rajan', 'Dr. S. Meena', '  Ravi   Kumar  ']) ok(V.name(n));
  ok(V.name('  Ravi   Kumar  '), 'Ravi Kumar');
  for (const n of ['', ' ', 'A', 'Ravi1', '123', "Robert'); DROP TABLE x;--", '<script>alert(1)</script>', '.Ravi', '-Ravi', 'Ravi\u0000', 'Ravi​kumar', 'a'.repeat(101)]) no(V.name(n));
  for (const x of [undefined, null, 5, {}, []]) no(V.name(x));
  no(V.name('', 'Your name'), /your name/i);
});

test('emails: normal addresses pass (lowercased); malformed ones are refused', () => {
  ok(V.email('Asha.K+test@Example.co.in'), 'asha.k+test@example.co.in'); ok(V.email('learner@adivas.test'));
  for (const e of ['', 'plain', 'a@b', 'a@b.c', '@x.com', 'a@@x.com', 'a b@x.com', 'a@x..com', '.a@x.com', 'a.@x.com', 'a..b@x.com', 'a@-x.com', 'a@x-.com', 'a@x.com.', 'a@x.c0m', 'a@' + 'x'.repeat(64) + '.com', 'x'.repeat(65) + '@x.com', 'a@x.com\nbcc:evil@x.com']) no(V.email(e), undefined);
  ok(V.email('', {required: false}), ''); no(V.email('', {required: true})); no(V.email(undefined)); no(V.email(42));
  no(V.email('a'.repeat(250) + '@x.com'));
});

test('mobile numbers: 10 digits starting 6-9, with optional +91 / 91 / 0; everything else refused', () => {
  for (const [i, o] of [['9876543210', '9876543210'], ['+91 98765 43210', '9876543210'], ['919876543210', '9876543210'], ['09876543210', '9876543210'], ['98765-43210', '9876543210'], ['(+91) 6000000001', '6000000001']]) ok(V.mobile(i), o);
  for (const i of ['', '12345', '5876543210', '98765432100', '987654321', 'abcdefghij', '9876 5432 1a', '+1 415 555 2671', '98765 43210 extra', '+++919876543210']) no(V.mobile(i));
  no(V.mobile(undefined)); no(V.mobile(9876543210));
});

test('phone: an Indian mobile, or an international number with a country code', () => {
  ok(V.phone('98765 43210'), '9876543210'); ok(V.phone('+44 20 7946 0958'), '+442079460958'); ok(V.phone('+1 (415) 555-2671'), '+14155552671');
  for (const i of ['', '+0123456789', '+12345', '+1234567890123456', '+44 abc', '123']) no(V.phone(i));
});

test('place, school and organisation names need letters and no markup', () => {
  for (const p of ['Madurai', 'St. Joseph’s College, Trichy', 'மதுரை', 'Govt. Higher Sec. School (Boys)', 'A & B Software Pvt. Ltd.']) ok(V.placeName(p, 'Place', 150));
  for (const p of ['', 'M', '12345', '<b>Madurai</b>', 'Madurai; DROP', 'x'.repeat(101), 'a=b', 'a@b', 'Mad\u0007urai']) no(V.placeName(p, 'Place'));
  ok(V.placeName('x'.repeat(150), 'Org', 150)); no(V.placeName('x'.repeat(151), 'Org', 150));
});

test('lines and paragraphs: trimmed, limited, never silently cut', () => {
  ok(V.line('  hello   world ', 1, 20, 'Title'), 'hello world'); no(V.line('x'.repeat(21), 1, 20, 'Title'), /20 characters or fewer/); no(V.line('', 1, 20, 'Title'), /enter title/i); no(V.line('a', 2, 20, 'Title'), /at least 2/);
  no(V.line('a\u0000b', 1, 10, 'Title'), /not allowed/); no(V.line(5, 1, 10, 'Title'));
  ok(V.paragraph('line one\r\n\r\n\r\n\r\nline two  ', 1, 100, 'Message'), 'line one\n\nline two'); no(V.paragraph('x'.repeat(1001), 1, 1000, 'Message')); no(V.paragraph('   ', 1, 1000, 'Message'));
  ok(V.paragraph('<b>markup</b> is data here', 1, 100, 'Message'));
});

test('integers accept numbers and digit strings, and refuse fractions, ranges and junk', () => {
  ok(V.integer(5, 1, 10, 'Capacity'), 5); ok(V.integer('7', 1, 10, 'Capacity'), 7);
  for (const v of [0, 11, 1.5, '1.5', 'x', '', null, undefined, NaN, Infinity, '1e3', ' 5 x']) no(V.integer(v, 1, 10, 'Capacity'));
  no(V.integer(11, 1, 10, 'Capacity'), /between 1 and 10/);
});

test('choices, codes and links', () => {
  ok(V.oneOf('online', ['online', 'offline'], 'Mode')); no(V.oneOf('hybrid', ['online', 'offline'], 'Mode')); no(V.oneOf(undefined, ['a'], 'Mode')); no(V.oneOf('toString', ['a'], 'Mode'));
  ok(V.code('CB-2026.A_1', 2, 40, 'Batch code')); for (const c of ['', 'a', '-ab', 'a b', 'a/b', 'a;b', 'x'.repeat(41)]) no(V.code(c, 2, 40, 'Batch code'));
  ok(V.httpsUrl('https://example.com/a?b=1')); for (const u of ['http://example.com', 'javascript:alert(1)', 'https://localhost', 'example.com', '', 'https://' + 'a'.repeat(500) + '.com']) no(V.httpsUrl(u));
});

test('moments: empty means none, bad dates are refused, the past is refused when it must be in the future', () => {
  const now = 1_800_000_000_000;
  ok(V.moment('', 'Closing time'), 0); ok(V.moment(undefined, 'Closing time'), 0); no(V.moment('', 'Closing time', {required: true}));
  ok(V.moment(now + 1000, 'Closing time', {future: true, now}), now + 1000); no(V.moment(now - 1, 'Closing time', {future: true, now}), /future/);
  for (const v of ['not a date', -5, 9e15, NaN, {}]) no(V.moment(v, 'Closing time'));
  ok(V.moment('2030-01-15T10:30', 'Closing time'));
});

test('check gathers every error, and returns clean values when all pass', () => {
  const bad = V.check({name: V.name(''), email: V.email('x'), phone: V.mobile('9876543210')});
  assert.equal(bad.ok, false); assert.deepEqual(Object.keys(bad.errors), ['name', 'email']);
  const good = V.check({name: V.name(' Asha  K '), phone: V.mobile('+91 98765 43210')});
  assert.equal(good.ok, true); assert.deepEqual(good.values, {name: 'Asha K', phone: '9876543210'});
});

test('staff accounts need a company address; learners and parents may use any', () => {
  const d = V.staffDomains(undefined); assert.deepEqual(d, ['techadivas.com']); assert.deepEqual(V.staffDomains(' TechAdivas.com , partner.org '), ['techadivas.com', 'partner.org']);
  for (const role of ['trainer', 'counsellor', 'finance_admin', 'academic_head', 'admin', 'institute_admin', 'super_admin']) { ok(V.workEmail('asha@techadivas.com', role, d)); ok(V.workEmail('Asha@TechAdivas.COM', role, d)); no(V.workEmail('asha@gmail.com', role, d), /company email/); no(V.workEmail('asha@techadivas.com.evil.io', role, d)); no(V.workEmail('asha@mail.techadivas.com', role, d)); no(V.workEmail('asha@techadivas.co', role, d)); }
  for (const role of ['learner', 'parent']) { ok(V.workEmail('asha@gmail.com', role, d)); ok(V.workEmail('asha@techadivas.com', role, d)); }
  ok(V.workEmail('x@partner.org', 'trainer', ['techadivas.com', 'partner.org']));
});
