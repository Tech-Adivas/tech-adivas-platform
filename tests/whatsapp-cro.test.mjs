import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {loadLib} from './load-ts.mjs';
import {newDb} from './pg-adapter.mjs';

// WhatsApp enquiry helper, conversion events and the campaign codes (owner brief 35).
const load = await loadLib(['site', 'whatsapp', 'cro-events', 'landing', 'rbac', 'events', 'path-finder', 'taxonomy']);
const W = await load('whatsapp'), S = await load('site'), C = await load('cro-events'), E = await load('events'), rbac = await load('rbac'), P = await load('path-finder'), T = await load('taxonomy');
const {db, pg} = await newDb();
await pg.exec("INSERT INTO courses(id,title,category,summary,duration,fee,weeks) VALUES ('c1','Course One','x','s','6w',0,6)");
const denied = p => assert.rejects(p, e => e instanceof rbac.Denied && e.status === 400);
const text = href => decodeURIComponent(new URL(href).searchParams.get('text'));

test('the link uses the institute number and encodes the message', () => {
  const h = W.waHref({kind: 'course', course: 'Generative AI & Agents - Level 2'});
  assert.equal(S.WHATSAPP_NUMBER, '917904490016'); assert.ok(h.startsWith('https://wa.me/917904490016?text='));
  assert.ok(!/[ &]/.test(h.split('?text=')[1]), 'spaces and ampersands are percent-encoded');
  assert.equal(text(h), 'Hi ADIVAS, I am interested in Generative AI & Agents. Please share the syllabus, total fees, batch timings and admission details.');
});
test('templates for every kind, with and without a course or interest', () => {
  assert.equal(W.waMessage({kind: 'hero'}), 'Hi ADIVAS, I would like to know the course fees, syllabus and next batch details.');
  assert.equal(W.waMessage({kind: 'sticky'}), W.waMessage({kind: 'hero'}));
  assert.match(W.waMessage({kind: 'hero', course: 'Data Science'}), /interested in Data Science/);
  assert.equal(W.waMessage({kind: 'course'}), W.waMessage({kind: 'hero'}));
  const p = W.waMessage({kind: 'path', interest: 'Cloud & DevOps', course: 'Cloud DevOps'});
  assert.match(p, /Cloud & DevOps/); assert.match(p, /Cloud DevOps/); assert.match(p, /personalised course plan, fees and next batch/);
  assert.match(W.waMessage({kind: 'workshop', course: 'RAG'}), /workshop on RAG/); assert.match(W.waMessage({kind: 'fee', course: 'RAG'}), /interested in RAG\. Please share the complete fee breakdown/); assert.match(W.waMessage({kind: 'counselling'}), /counsellor/);
});
test('course names are shortened and cleaned; no personal data is ever asked for', () => {
  assert.equal(W.shortCourseName('  Python   Full Stack - Django and React '), 'Python Full Stack'); assert.equal(W.shortCourseName('a\u0000b\nc'), 'a b c'); assert.equal(W.shortCourseName(undefined), ''); assert.ok(W.shortCourseName('x'.repeat(300)).length <= 80);
  for (const k of ['hero', 'course', 'path', 'workshop', 'fee', 'counselling', 'sticky']) assert.doesNotMatch(W.waMessage({kind: k, course: 'Data Science', interest: 'Cloud'}), /my name|phone|email|@|\d{6}/i, k);
});
test('every public course maps to a clean message', () => { for (const c of T.publicCourses) { const t = text(W.waHref({kind: 'course', course: c.title})); assert.ok(t.includes(W.shortCourseName(c.title)) && t.length < 300, c.id); } });
test('conversion events map to stored names, and campaign codes are sanitised and limited', () => {
  assert.deepEqual(C.toStored('hero_whatsapp_click'), {name: 'whatsapp_click', ref: 'hero'});
  assert.deepEqual(C.toStored('course_whatsapp_click', 'generative-ai'), {name: 'whatsapp_click', ref: 'course:generative-ai'});
  assert.deepEqual(C.toStored('course_interest_selected', 'ai'), {name: 'goal', ref: 'interest:ai'});
  assert.deepEqual(C.toStored('learning_path_started'), {name: 'path_start', ref: ''}); assert.deepEqual(C.toStored('learning_path_completed'), {name: 'path_done', ref: ''});
  assert.deepEqual(C.toStored('counselling_request_click'), {name: 'whatsapp_click', ref: 'counselling'}); assert.deepEqual(C.toStored('phone_click'), {name: 'phone_click', ref: ''});
  assert.equal(C.utmFromSearch('?utm_source=Google&utm_medium=CPC&utm_campaign=Spring%20Batch!'), 'google~cpc~spring-batch'); assert.equal(C.utmFromSearch('?q=1'), '');
  assert.equal(C.utmFromSearch('?utm_source=' + 'a'.repeat(99)).split('~')[0].length, 24); assert.equal(C.utmFromSearch('?utm_source=<script>').split('~')[0], 'script');
});
test('the server stores conversion events with campaign codes and refuses anything else', async () => {
  const T0 = Date.UTC(2031, 5, 10, 8, 0);
  await E.recordEvent(db, 'whatsapp_click', 'hero~google~cpc~spring', T0); await E.recordEvent(db, 'whatsapp_click', 'hero~google~cpc~spring', T0); await E.recordEvent(db, 'whatsapp_click', 'course:generative-ai', T0);
  await E.recordEvent(db, 'whatsapp_click', '', T0); await E.recordEvent(db, 'goal', 'interest:ai~~~x', T0); await E.recordEvent(db, 'path_start', '', T0); await E.recordEvent(db, 'path_done', '~whatsapp~~', T0);
  const rows = (await pg.query('SELECT name,ref,hits FROM site_events ORDER BY name,ref')).rows.map(r => [r.name, r.ref, Number(r.hits)]);
  assert.deepEqual(rows.find(r => r[1] === 'hero~google~cpc~spring'), ['whatsapp_click', 'hero~google~cpc~spring', 2]); assert.equal(rows.length, 6);
  for (const [n, r] of [['whatsapp_click', 'hero~Google~a~b'], ['whatsapp_click', 'hero~a~b'], ['whatsapp_click', 'hero~~~'], ['whatsapp_click', 'free-text'], ['whatsapp_click', "hero~a'; drop~b~c"], ['whatsapp_click', 'hero~' + 'a'.repeat(25) + '~b~c'], ['course_view', 'c1~a~b~c'], ['landing', 'google:home~a~b~c'], ['phone_click', 'hero'], ['path_done', 'x']]) await denied(E.recordEvent(db, n, r, T0));
  assert.deepEqual((await pg.query("SELECT column_name FROM information_schema.columns WHERE table_name='site_events' ORDER BY column_name")).rows.map(r => r.column_name), ['day', 'hits', 'name', 'ref']);
});
test('Find my course gives an answer from the first choice, never a young learners course, and only taught interests', () => {
  const pool = T.publicCourses.map(c => ({id: c.id, title: c.title, level: c.level, weeks: c.weeks, outcome: c.summary, tiers: ['college', 'professional']}));
  for (const i of P.INTERESTS) assert.ok(P.findCourses(pool, {interest: i.id}).length >= 1, i.id);
  assert.deepEqual(P.INTERESTS.map(i => i.label), ['AI & Emerging Technologies', 'Software & Full-Stack Development', 'Data Analytics & Machine Learning', 'Cloud & DevOps']);
  const kids = [{id: 'ai-digital-explorer-kids', title: 'k', level: 'beginner', weeks: 8, outcome: 'o'.repeat(20), tiers: ['school']}];
  assert.deepEqual(P.findCourses(kids, {interest: 'ai'}), []);
});
test('the components send nothing before a tap: plain links, no script redirect, one number', () => {
  const cta = readFileSync('app/whatsapp-cta.tsx', 'utf8'), home = readFileSync('app/school-home.tsx', 'utf8');
  assert.match(cta, /target="_blank" rel="noopener noreferrer"/); assert.ok(!/window\.open|location\.(href|assign)|setTimeout|useEffect/.test(cta));
  assert.ok(!/917904490016|wa\.me/.test(cta + home), 'the number lives in lib/site.ts only');
  assert.match(readFileSync('app/school/courses/[id]/page.tsx', 'utf8'), /<WhatsAppCta kind="course"/);
  assert.match(home, /Live online training/); assert.match(home, /Classroom training/); assert.match(home, /Anna Nagar, Madurai/);   // the band under the hero names both ways to learn
  assert.ok(!/\b(verified|practising|placement|EMI|discount)\b/i.test(home));
});
