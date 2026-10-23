import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {loadLib} from './load-ts.mjs';
import {newDb} from './pg-adapter.mjs';

// Fee explorer, written-quotation lead and finder result (owner brief 39).
const load = await loadLib(['rbac', 'mailer', 'site', 'outbox', 'enquiry', 'notifications', 'verify', 'validate', 'invalid', 'leads', 'fee-explorer', 'fee-format', 'batch-labels', 'whatsapp', 'cro-events', 'events', 'landing']);
const F = await load('fee-explorer'), L = await load('leads'), W = await load('whatsapp'), C = await load('cro-events');
const {db, pg} = await newDb();
await pg.query("INSERT INTO courses(id,title,category,summary,duration,fee,weeks,active) VALUES('generative-ai','Generative AI','x','x','1',0,12,1) ON CONFLICT DO NOTHING");
const text = href => decodeURIComponent(new URL(href).searchParams.get('text'));
const B = [{id: 'b1', courseId: 'a', mode: 'online', startsOn: Date.UTC(2026, 10, 12)}, {id: 'b2', courseId: 'a', mode: 'offline', startsOn: Date.UTC(2026, 10, 2)}, {id: 'b3', courseId: 'a', mode: 'online', startsOn: Date.UTC(2026, 11, 1)}];

test('fee display: published fee with the note, or Request Fee Details when missing', () => {
  const v = F.feeView(28000 + 0); assert.equal(v.hasFee, true); assert.match(v.amount, /28,000/); assert.match(v.note, /GST as applicable and the examination fee are charged separately/);
  for (const bad of [undefined, null, 0, -5, 1.5]) { const m = F.feeView(bad); assert.equal(m.hasFee, false); assert.equal(m.amount, null); assert.equal(m.requestLabel, 'Request Fee Details'); }
});
test('no total is ever shown, and unconfirmed components say they are in the written quotation', () => {
  const v = F.feeView(10000); assert.equal(v.totalShown, false);
  assert.equal(v.rows.find(r => r.label === 'Total payable').value, 'Shared in your written quotation');
  assert.equal(v.rows.filter(r => /\d/.test(r.value)).length, 1, 'only the course fee carries a number');
  assert.ok(!v.rows.some(r => /discount|emi|instalment|0%/i.test(r.label + r.value)));
});
test('modes come only from real open batches; none means no mode choice', () => {
  assert.deepEqual(F.modesFor(B, 'a'), ['offline', 'online']); assert.deepEqual(F.modesFor(B, 'zzz'), []);
  assert.equal(F.NO_MODE_TEXT, 'Ask about online and classroom availability');
  assert.deepEqual(F.batchesFor(B, 'a', 'online').map(b => b.id), ['b1', 'b3']); assert.deepEqual(F.batchesFor(B, 'a').map(b => b.id), ['b2', 'b1', 'b3']);
  assert.equal(F.startLabel(Date.UTC(2026, 10, 12)), 'Starts 12 November 2026');
});
test('payment text is the counsellor line, with no method list', () => {
  assert.equal(F.PAYMENT_TEXT, 'Ask Our Counsellor About Available Payment Options.');
  const src = readFileSync('app/fee-explorer.tsx', 'utf8') + readFileSync('lib/fee-explorer.ts', 'utf8');
  assert.doesNotMatch(src, /\bUPI\b|credit card|debit card|net banking|\bEMI\b|0% interest|verified|tcps/i);
  assert.doesNotMatch(src, /1 hour|one hour/i);
});
test('WhatsApp fee message: course and mode only; mode omitted when none', () => {
  assert.equal(text(W.waHref({kind: 'fee', course: 'Generative AI - Level 2', mode: 'Online'})), 'Hi ADIVAS, I am interested in Generative AI through Online. Please share the complete fee breakdown, syllabus, batch timings and available payment options.');
  assert.equal(text(W.waHref({kind: 'fee', course: 'Generative AI'})), 'Hi ADIVAS, I am interested in Generative AI. Please share the complete fee breakdown, syllabus, batch timings and available payment options.');
  assert.doesNotMatch(W.waMessage({kind: 'fee', course: 'X', mode: 'Online'}), /@|\d{6}/);
});
test('finder WhatsApp message carries only the recommended track and course', () => {
  const m = W.waMessage({kind: 'path', interest: 'Cloud & DevOps', course: 'Cloud DevOps - Level 2'});
  assert.match(m, /Cloud & DevOps/); assert.match(m, /especially Cloud DevOps/); assert.doesNotMatch(m, /beginner|school|college|knowledge|salary/i);
});
test('tracking events store as anonymous codes under allowed names', () => {
  assert.deepEqual(C.toStored('fee_whatsapp_click'), {name: 'whatsapp_click', ref: 'fee'});
  for (const n of ['fee_explorer_start', 'fee_enquiry_click', 'explore_courses_click', 'finder_result_view']) assert.equal(C.toStored(n).name, 'goal', n);
});
test('a quotation request creates a fee_request lead from fee-explorer with consent recorded, and needs consent', async () => {
  await L.createLead(db, {name: 'Asha Kumar', phone: '9876543210', consent: true, requestType: 'fee_request', courseId: 'generative-ai', source: 'fee-explorer | ', message: 'Written quotation request\nMode: Online'}, {emails: false, site: 'school'});
  const r = (await pg.query("SELECT request_type,source_detail,consent_at,consent_site,consent_version,interest_course_id FROM leads WHERE phone_norm='9876543210'")).rows[0];
  assert.equal(r.request_type, 'fee_request'); assert.match(r.source_detail, /^fee-explorer/); assert.ok(Number(r.consent_at) > 0); assert.equal(r.consent_site, 'school'); assert.ok(r.consent_version); assert.equal(r.interest_course_id, 'generative-ai');
  await assert.rejects(L.createLead(db, {name: 'No Consent', phone: '9876543211', requestType: 'fee_request', source: 'fee-explorer'}, {emails: false, site: 'school'}));
  assert.match(F.quotationContext('online', B[0]), /Written quotation request\nMode: Online\nBatch: Starts 12 November 2026/);
});
test('the pages mount the explorer and the finder keeps three questions, guidance wording, no salary and no contact gate', () => {
  assert.match(readFileSync('app/school/courses/page.tsx', 'utf8'), /<FeeExplorer/); assert.match(readFileSync('app/school/contact/page.tsx', 'utf8'), /<FeeExplorer/);
  const f = readFileSync('app/path-finder-client.tsx', 'utf8');
  assert.match(f, /not a career prediction/); assert.match(f, /Get My Personalised Learning Plan on WhatsApp/); assert.match(f, /Explore Recommended Courses/);
  assert.doesNotMatch(f, /salary|LPA|lakh|₹|type="tel"|type="email"/i);
});
