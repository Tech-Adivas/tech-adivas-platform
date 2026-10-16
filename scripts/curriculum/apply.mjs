// node scripts/curriculum/apply.mjs --check <id>...|all     lint overlays and validate the merged course; writes nothing
// node scripts/curriculum/apply.mjs <id>...|all             the same, then archive the current course file and write the merged one
import {existsSync, mkdirSync, copyFileSync, writeFileSync} from 'node:fs';
import {CC, CAT, allIds, briefFile, buildBrief, courseFile, lintOverlay, merge, overlayFile, readJson} from './lib.mjs';
const args = process.argv.slice(2), check = args.includes('--check'), want = args.filter(a => !a.startsWith('--')), ids = want.includes('all') || !want.length ? allIds() : want;
let bad = 0, written = 0;
for (const id of ids) {
  if (!existsSync(overlayFile(id))) { console.log(`skip ${id}: no overlay yet`); continue; }
  let o; try { o = readJson(overlayFile(id)); } catch (e) { console.log(`FAIL ${id}: invalid JSON (${e.message})`); bad++; continue; }
  const brief = existsSync(briefFile(id)) ? readJson(briefFile(id)) : buildBrief(id), errs = lintOverlay(o, brief);
  const course = readJson(courseFile(id)), merged = errs.length ? null : merge(course, o), rec = CAT.catalogue.find(x => x.id === id);
  const vErrs = merged ? CC.validateCourse(merged, {id, weeks: rec.weeks}) : [];
  if (merged && JSON.stringify(merged.weeks.map(w => [w.n, w.hours, w.module, w.segments])) !== JSON.stringify(course.weeks.map(w => [w.n, w.hours, w.module, w.segments]))) vErrs.push('structure changed (weeks, hours or segments)');
  if (errs.length || vErrs.length) { bad++; console.log(`FAIL ${id} (${errs.length + vErrs.length} problems)`); [...errs, ...vErrs].slice(0, 30).forEach(x => console.log('  - ' + x)); continue; }
  if (check) { console.log(`ok   ${id}`); continue; }
  mkdirSync('content/archive/pre-curriculum-2026', {recursive: true}); const arc = `content/archive/pre-curriculum-2026/${id}.json`; if (!existsSync(arc)) copyFileSync(courseFile(id), arc);
  writeFileSync(courseFile(id), JSON.stringify(merged, null, 2) + '\n'); written++; console.log(`wrote ${id}`);
}
if (!check) console.log(`${written} course file(s) written`);
process.exit(bad ? 1 : 0);
