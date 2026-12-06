import test from 'node:test';
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {loadLib} from './load-ts.mjs';

const load = await loadLib(['catalogue', 'taxonomy', 'site', 'challenge-email']);
const E = await load('challenge-email');
const result = {percent: 60, review: Array.from({length: 15}, (_, i) => ({correct: i < 9})), strengths: ['Explain what a server is', 'Order the steps of a pipeline'], toDevelop: ['Read a deployment plan'],
  roadmap: {summary: 'You have a good start in cloud ideas.', startAt: {id: 'cloud-devops', title: 'Cloud & DevOps', level: 'Intermediate', why: 'It builds directly on what you showed.'},
    path: [{step: 1, id: 'linux-administration', title: 'Linux Administration', level: 'Intermediate', weeks: 8}, {step: 2, id: 'cloud-devops', title: 'Cloud & DevOps', level: 'Intermediate', weeks: 24}]}};

test('the result email has a subject, a designed HTML body and a plain-text copy with the same facts', () => {
  const m = E.challengeEmail({first: 'Priya', subjectLabel: 'Cloud & DevOps', levelLabel: 'College student or graduate', baseUrl: 'https://school.techadivas.com', result});
  assert.match(m.subject, /9 of 15/); assert.match(m.html, /<table/); assert.match(m.html, /Priya/); assert.match(m.html, /\/school\/courses\/linux-administration/);
  assert.match(m.text, /9 of 15/); assert.match(m.text, /Linux Administration/); assert.match(m.text, /https:\/\/school\.techadivas\.com\/school\/courses\/cloud-devops/);
  assert.doesNotMatch(m.html + m.text, /₹|\bRs\.?\s?\d|fee of|price|guarantee/i, 'no fees or promises in the email');
  writeFileSync('/tmp/challenge-email.html', m.html);
});
test('names and text from the person are escaped in the HTML', () => {
  const m = E.challengeEmail({first: '<img src=x onerror=alert(1)>', subjectLabel: 'A & B', levelLabel: 'x', baseUrl: 'https://school.techadivas.com', result});
  assert.doesNotMatch(m.html, /<img src=x/); assert.match(m.html, /&lt;img src=x/); assert.match(m.html, /A &amp; B/);
});
