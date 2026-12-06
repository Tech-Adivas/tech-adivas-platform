// node scripts/curriculum/brief.mjs <id>...|all   writes content/curriculum-2026/briefs/<id>.json (the facts an author works from)
import {writeFileSync} from 'node:fs';
import {allIds, briefFile, buildBrief} from './lib.mjs';
const args = process.argv.slice(2), ids = args.includes('all') || !args.length ? allIds() : args;
for (const id of ids) { writeFileSync(briefFile(id), JSON.stringify(buildBrief(id), null, 1)); console.log('brief', id); }
