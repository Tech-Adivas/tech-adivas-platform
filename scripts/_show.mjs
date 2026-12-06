import {readFileSync} from 'node:fs';
for (const id of process.argv.slice(2)) { const c = JSON.parse(readFileSync('content/courses/'+id+'.json','utf8'));
  console.log('\n##', id, `(${c.weeks.length} weeks)`); console.log('weeks:', c.weeks.map(w=>w.n+':'+w.title.replace(/^Week \d+:?\s*/,'').slice(0,34)).join(' | '));
  for (const q of c.questions) console.log(q.id.padEnd(8), q.tier[0], 'w'+String(q.week).padEnd(2), q.en.q.replace(/\s+/g,' ').slice(0,105)); }
