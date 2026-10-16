// Usage: npm run validate-content            (all courses present in content/courses)
//        npm run validate-content -- dca dcad (specific ids)
import {readdirSync, readFileSync, existsSync} from 'node:fs';
import {loadLib} from '../tests/load-ts.mjs';

const load = await loadLib(['catalogue', 'course-content']);
const {catalogue} = await load('catalogue');
const {validateCourse} = await load('course-content');
const ids = process.argv.slice(2).length ? process.argv.slice(2) : readdirSync('content/courses').filter(f => f.endsWith('.json')).map(f => f.replace('.json', ''));
let bad = 0;
for (const id of ids) {
  const rec = catalogue.find(c => c.id === id), file = `content/courses/${id}.json`;
  if (!rec) { console.log(`FAIL ${id}: not a catalogue id`); bad++; continue; }
  if (!existsSync(file)) { console.log(`FAIL ${id}: no file`); bad++; continue; }
  let data; try { data = JSON.parse(readFileSync(file, 'utf8')); } catch (e) { console.log(`FAIL ${id}: invalid JSON (${e.message})`); bad++; continue; }
  const errs = validateCourse(data, {id, weeks: rec.weeks});
  if (errs.length) { bad++; console.log(`FAIL ${id} (${errs.length} problems)`); errs.slice(0, 25).forEach(e => console.log('  - ' + e)); } else console.log(`ok   ${id}`);
}
process.exit(bad ? 1 : 0);
