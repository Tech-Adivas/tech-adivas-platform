import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';

// Working notes such as "NEEDS-EXPERT" may live in a course's review actions, never in text a learner or buyer reads.
const walk = (o, path, out) => {
  if (Array.isArray(o)) o.forEach((v, i) => walk(v, `${path}[${i}]`, out));
  else if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) walk(v, `${path}.${k}`, out);
  else if (typeof o === 'string' && /NEEDS-[A-Z]+|\bTODO\b|\bTBD\b|FIXME/.test(o)) out.push(path);
};

test('no working-note markers appear in learner-facing course text', () => {
  const bad = [];
  for (const f of readdirSync('content/courses').filter(x => x.endsWith('.json'))) {
    const d = JSON.parse(readFileSync('content/courses/' + f, 'utf8')), hits = [];
    walk(d, '', hits);
    for (const h of hits) if (!/reviewActions|\.syllabus\.(reviewActions|status|source)|trainerNote/.test(h)) bad.push(f + h);
  }
  assert.deepEqual(bad, [], 'working notes in learner-facing text: ' + bad.join(', '));
});
