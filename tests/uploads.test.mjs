import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer as netServer} from 'node:net';
import {createServer as httpServer} from 'node:http';
import {mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {loadLib} from './load-ts.mjs';
import {newDb} from './pg-adapter.mjs';

const load = await loadLib(['rbac', 'mailer', 'notifications', 'grading', 'course-content', 'quiz', 'ops', 'learning', 'storage', 'scan', 'uploads']);
const rbac = await load('rbac'), U = await load('uploads'), St = await load('storage'), L = await load('learning'), ops = await load('ops'), scan = await load('scan');
const denied = (p, status) => assert.rejects(p, e => e instanceof rbac.Denied && (status === undefined || e.status === status), 'expected Denied' + (status ? ' ' + status : ''));

// ---- test file builders --------------------------------------------------------------------------------------------------
const pdf = (n = 100) => Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.alloc(n, 65)]);
const png = () => Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(40, 1)]);
const jpg = () => Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(40, 2)]);
function zip(entries, extra = {}) {                      // minimal stored zip: local headers + central directory + end record
  const locals = [], cds = []; let off = 0;
  for (const [name, data, declared] of entries) {
    const n = Buffer.from(name), d = Buffer.from(data), lh = Buffer.alloc(30); lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(n.length, 26);
    const size = declared ?? d.length, cd = Buffer.alloc(46); cd.writeUInt32LE(0x02014b50, 0); cd.writeUInt32LE(d.length, 20); cd.writeUInt32LE(size, 24); cd.writeUInt16LE(n.length, 28); cd.writeUInt32LE(off, 42);
    locals.push(lh, n, d); cds.push(cd, n); off += 30 + n.length + d.length;
  }
  const cdBuf = Buffer.concat(cds), end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(entries.length, 8); end.writeUInt16LE(entries.length, 10); end.writeUInt32LE(cdBuf.length, 12); end.writeUInt32LE(off, 16);
  return Buffer.concat([...locals, cdBuf, end]);
}
const docx = (extra = []) => zip([['[Content_Types].xml', '<Types/>'], ['word/document.xml', '<w/>'], ...extra]);
const prep = (name, bytes) => U.prepareFiles([{name, bytes: new Uint8Array(bytes)}]);

test('only allowlisted types are accepted, judged by extension AND content', async () => {
  for (const [n, b] of [['work.pdf', pdf()], ['shot.PNG', png()], ['photo.jpeg', jpg()], ['notes.txt', Buffer.from('hello')], ['data.csv', Buffer.from('a,b\n1,2')], ['main.py', Buffer.from('print(1)')], ['மதிப்பெண்.pdf', pdf()], ['report.docx', docx()], ['project.zip', zip([['readme.md', 'hi'], ['src/app.py', 'x']])]])
    assert.equal((await prep(n, b)).length, 1, n);
  for (const n of ['virus.exe', 'logo.svg', 'page.php', 'noextension', 'archive.tar.gz', 'script.sh', 'macro.docm', 'report.pdf.exe', 'a.html.exe']) await denied(prep(n, Buffer.from('x')), 400);
});

test('the content must match the claimed type (disguised files are refused)', async () => {
  const exe = Buffer.concat([Buffer.from('MZ'), Buffer.alloc(100, 7)]);
  await denied(prep('invoice.pdf', exe), 400);
  await denied(prep('photo.png', pdf()), 400);
  await denied(prep('photo.jpg', png()), 400);
  await denied(prep('doc.pdf', Buffer.from('<html><script>alert(1)</script>')), 400);
  await denied(prep('notes.txt', Buffer.from([0x68, 0x00, 0x69])), 400);                                   // NUL byte: not text
  await denied(prep('notes.txt', Buffer.from([0xff, 0xfe, 0xfa, 0x41])), 400);                              // not UTF-8
  await denied(prep('report.docx', Buffer.from('plain text pretending to be a document')), 400);
  await denied(prep('report.docx', zip([['hello.txt', 'a']])), 400);                                         // a zip, not an Office document
  await denied(prep('sheet.xlsx', docx()), 400);                                                             // wrong Office family
  await denied(prep('empty.pdf', Buffer.alloc(0)), 400);
  await denied(prep('x.zip', Buffer.from('not a zip at all')), 400);
});

test('Office files with macros and zips with programs, traversal or bombs are refused', async () => {
  await denied(prep('macro.docx', docx([['word/vbaProject.bin', 'evil']])), 400);
  await denied(prep('a.zip', zip([['../../etc/cron.d/x', 'x']])), 400);
  await denied(prep('a.zip', zip([['/abs/path.txt', 'x']])), 400);
  await denied(prep('a.zip', zip([['C:/win/x.txt', 'x']])), 400);
  await denied(prep('a.zip', zip([['tools/setup.exe', 'MZ']])), 400);
  await denied(prep('a.zip', zip([['run.BAT', 'del *']])), 400);
  await denied(prep('bomb.zip', zip([['big.txt', 'a'.repeat(100), 150 * 1024 * 1024]])), 400);              // declares 150 MB inside 100 bytes
  await denied(prep('many.zip', zip(Array.from({length: 1001}, (_, i) => [`f${i}.txt`, 'x']))), 400);
  await denied(prep('empty.zip', zip([])), 400);                                                              // no entries at all
  const truncated = zip([['a.txt', 'x']]).subarray(0, 40);
  await denied(prep('t.zip', truncated), 400);
  assert.equal((await prep('ok.zip', zip([['src/main.js', 'console.log(1)'], ['README.md', '# hi']]))).length, 1);
});

test('limits: size, count and total', async () => {
  await denied(prep('big.pdf', pdf(10 * 1024 * 1024 + 1)), 400);
  assert.equal((await prep('limit.pdf', pdf(10 * 1024 * 1024 - 20))).length, 1);
  await denied(U.prepareFiles(Array.from({length: 6}, (_, i) => ({name: `f${i}.txt`, bytes: new Uint8Array([65])}))), 400);
  await denied(U.prepareFiles(Array.from({length: 3}, (_, i) => ({name: `p${i}.pdf`, bytes: new Uint8Array(pdf(9.5 * 1024 * 1024))}))), 400);
  assert.deepEqual(await U.prepareFiles([]), []);
});

test('filenames are sanitised; unicode names survive; the extension is always kept', () => {
  const s = U.sanitizeName;
  assert.equal(s('../../etc/passwd'), 'passwd'); assert.equal(s('..\\..\\windows\\win.ini'), 'win.ini');
  assert.equal(s('.hidden.txt'), 'hidden.txt'); assert.equal(s('bad<>:"|?*name.pdf'), 'bad_______name.pdf');
  assert.equal(s('line\nbreak\u0000.txt'), 'line_break_.txt'); assert.equal(s('மதிப்பெண் அறிக்கை.pdf'), 'மதிப்பெண் அறிக்கை.pdf');
  const long = s('x'.repeat(300) + '.pdf'); assert.ok(long.length <= 100 && long.endsWith('.pdf'));
  assert.equal(s(''), 'file'); assert.equal(s('...'), 'file');
});

test('a ClamAV scanner is used when configured: infected files are refused, outages follow the policy', async () => {
  const seen = [];
  const srv = netServer(sock => { let buf = Buffer.alloc(0), started = false;
    sock.on('data', d => { buf = Buffer.concat([buf, d]);
      if (!started && buf.length >= 10) started = true;
      // parse length-prefixed chunks after the 10-byte command; answer on the terminating zero chunk, as clamd does
      let o = 10, payload = [];
      while (started && o + 4 <= buf.length) { const len = buf.readUInt32BE(o); if (len === 0) { seen.push(buf); sock.end(Buffer.concat(payload).includes('EICAR') ? 'stream: Eicar-Test-Signature FOUND\0' : 'stream: OK\0'); return; } if (o + 4 + len > buf.length) break; payload.push(buf.subarray(o + 4, o + 4 + len)); o += 4 + len; } }); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const port = srv.address().port;
  process.env.CLAMAV_HOST = '127.0.0.1'; process.env.CLAMAV_PORT = String(port);
  try {
    const ok = await prep('clean.txt', Buffer.from('hello world'));
    assert.equal(ok[0].scan, 'clean');
    const wire = seen[0]; assert.equal(wire.subarray(0, 10).toString('latin1'), 'zINSTREAM\0'); assert.equal(wire.readUInt32BE(10), 11); assert.equal(wire.readUInt32BE(wire.length - 4), 0, 'a zero-length chunk ends the stream');
    await denied(prep('eicar.txt', Buffer.from('X5O!P%@AP EICAR-STANDARD-ANTIVIRUS-TEST-FILE')), 400);
  } finally { await new Promise(r => srv.close(r)); }
  process.env.CLAMAV_PORT = '1';                                                                                 // nothing listens here
  assert.equal((await prep('a.txt', Buffer.from('x')))[0].scan, 'unscanned', 'optional scanning: store as unscanned');
  process.env.UPLOAD_SCAN = 'required'; await denied(prep('a.txt', Buffer.from('x')), 503);
  delete process.env.CLAMAV_HOST; await denied(prep('a.txt', Buffer.from('x')), 503);
  delete process.env.UPLOAD_SCAN; delete process.env.CLAMAV_PORT;
  assert.equal((await prep('a.txt', Buffer.from('x')))[0].scan, 'unscanned');
});

test('storage providers: local (no traversal), memory, and GCS against a fake JSON API', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'adv-store-')), local = new St.LocalStorage(dir);
  await local.put('submissions/a1/s1/f1', new Uint8Array([1, 2, 3]), 'x');
  assert.deepEqual([...await local.get('submissions/a1/s1/f1')], [1, 2, 3]);
  assert.equal(await local.get('submissions/a1/s1/missing'), null);
  await local.delete('submissions/a1/s1/f1'); assert.equal(await local.get('submissions/a1/s1/f1'), null);
  for (const bad of ['../outside', 'a/../../b', '/etc/passwd', 'a//b', 'x']) await assert.rejects(local.put(bad, new Uint8Array([1]), 'x'), /Invalid storage key/);
  const mem = new St.MemoryStorage(); await mem.put('submissions/k1/s/f', new Uint8Array([9]), 'x'); assert.deepEqual([...await mem.get('submissions/k1/s/f')], [9]);

  const calls = [], store = new Map();
  const api = httpServer(async (req, res) => {
    const chunks = []; for await (const c of req) chunks.push(c); const body = Buffer.concat(chunks), url = new URL(req.url, 'http://x');
    calls.push([req.method, url.pathname, url.searchParams.get('uploadType'), url.searchParams.get('name'), url.searchParams.get('alt'), req.headers['content-type'], req.headers.authorization || null]);
    const m = url.pathname.match(/^\/storage\/v1\/b\/([^/]+)\/o\/(.+)$/);
    if (req.method === 'POST' && url.pathname === '/upload/storage/v1/b/adv-bucket/o') { store.set(url.searchParams.get('name'), body); res.writeHead(200).end('{}'); }
    else if (req.method === 'GET' && m) { const v = store.get(decodeURIComponent(m[2])); v ? res.writeHead(200).end(v) : res.writeHead(404).end(); }
    else if (req.method === 'DELETE' && m) { store.delete(decodeURIComponent(m[2])); res.writeHead(204).end(); }
    else res.writeHead(500).end();
  });
  await new Promise(r => api.listen(0, '127.0.0.1', r));
  process.env.STORAGE_EMULATOR_HOST = `http://127.0.0.1:${api.address().port}`;
  try {
    const g = new St.GcsStorage('adv-bucket');
    await g.put('submissions/aa/ss/f1', new Uint8Array([7, 8]), 'application/pdf');
    assert.deepEqual(calls[0].slice(0, 6), ['POST', '/upload/storage/v1/b/adv-bucket/o', 'media', 'submissions/aa/ss/f1', null, 'application/pdf']);
    assert.deepEqual([...await g.get('submissions/aa/ss/f1')], [7, 8]);
    assert.equal(calls[1][1], '/storage/v1/b/adv-bucket/o/submissions%2Faa%2Fss%2Ff1'); assert.equal(calls[1][4], 'media');
    assert.equal(await g.get('submissions/aa/ss/missing'), null);
    await g.delete('submissions/aa/ss/f1'); assert.equal(store.size, 0); await g.delete('submissions/aa/ss/f1');   // deleting twice is fine
    assert.ok(calls.every(c => c[6] === null), 'the emulator is used without credentials');
    await assert.rejects(g.put('../x', new Uint8Array([1]), 'x'), /Invalid storage key/);
  } finally { delete process.env.STORAGE_EMULATOR_HOST; await new Promise(r => api.close(r)); }
});

// ---- submissions with files ------------------------------------------------------------------------------------------------
const {db, pg} = await newDb();
const DAY = 864e5, NOW = Date.UTC(2031, 5, 1, 6, 0), START = NOW - 15 * DAY, as = (id, role) => ({id, role});
const users = {a1: 'admin', t1: 'trainer', t2: 'trainer', c1: 'counsellor', l1: 'learner', l2: 'learner', l3: 'learner'};
for (const [id, role] of Object.entries(users)) await db.prepare('INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role) VALUES(?,?,?,?,?,?,?,?,?)').bind(id, 'Name ' + id, id + '@x.in', '9000000000', 'Madurai', 'h', 's', 1, role).run();
await pg.exec("INSERT INTO courses(id,title,category,summary,duration,fee,weeks) VALUES ('c1','Course One','x','s','6w',0,6),('c2','Course Two','x','s','6w',0,6)");
const bid = (await ops.createBatch(db, as('a1', 'admin'), {code: 'C1-ON', courseId: 'c1', mode: 'online', trainerId: 't1', capacity: 10, startsOn: START})).id;
for (const l of ['l1', 'l2']) await ops.addMember(db, as('a1', 'admin'), bid, l);
await pg.exec("INSERT INTO teaching(staff_id,course_id) VALUES ('t2','c2')");
const aid = (await L.createAssignment(db, as('t1', 'trainer'), {courseId: 'c1', week: 1, title: 'Week 1 task', brief: 'Create a folder structure and describe it in a short note.', rubric: [{criterion: 'Result', weight: 60}, {criterion: 'Clarity', weight: 40}], due: NOW + 3 * DAY})).id;
await L.submitAssignmentForReview(db, as('t1', 'trainer'), aid); await L.approveAssignment(db, as('a1', 'admin'), aid); await L.publishAssignment(db, as('t1', 'trainer'), aid);
const f = (name, bytes) => ({name, bytes: new Uint8Array(bytes)});

test('submissions: text only, files only, or both; never neither', async () => {
  const mem = new St.MemoryStorage();
  await denied(U.submitWorkWithFiles(db, mem, as('l1', 'learner'), aid, '   ', [], NOW), 400);
  await denied(U.submitWorkWithFiles(db, mem, as('l3', 'learner'), aid, 'x', [], NOW), 404);                  // not enrolled
  await denied(U.submitWorkWithFiles(db, mem, as('t1', 'trainer'), aid, 'x', [], NOW), 403);
  await denied(U.submitWorkWithFiles(db, null, as('l1', 'learner'), aid, 'x', [f('a.pdf', pdf())], NOW), 503);   // storage not configured
  assert.equal((await pg.query('SELECT count(*)::int n FROM assignment_submissions')).rows[0].n, 0, 'nothing was created');
  await denied(U.submitWorkWithFiles(db, mem, as('l1', 'learner'), aid, 'x', [f('virus.exe', Buffer.from('MZ'))], NOW), 400);
  assert.equal(mem.objects.size, 0, 'a refused upload stores nothing');
  const r = await U.submitWorkWithFiles(db, mem, as('l1', 'learner'), aid, '', [f('folders.png', png()), f('note.txt', Buffer.from('My naming rules.'))], NOW);
  assert.equal(r.attempt, 1); assert.equal(r.files.length, 2); assert.equal(mem.objects.size, 2);
  const rows = (await pg.query('SELECT * FROM files ORDER BY name')).rows;
  assert.deepEqual(rows.map(x => x.name), ['folders.png', 'note.txt']);
  assert.ok(rows.every(x => x.storage_key.startsWith(`submissions/${aid}/l1/`) && x.sha256.length === 64 && !x.storage_key.includes('png')), 'random key, no original name');
  assert.equal(rows[1].sha256, createHash('sha256').update('My naming rules.').digest('hex'));
  await denied(U.submitWorkWithFiles(db, mem, as('l1', 'learner'), aid, 'again', [], NOW), 409);              // one pending submission
  assert.equal((await U.submitWorkWithFiles(db, mem, as('l2', 'learner'), aid, 'text only work', [], NOW)).files.length, 0);
});

test('a storage outage or a database failure leaves no orphaned files or half-made submissions', async () => {
  const l3 = 'l3'; await ops.addMember(db, as('a1', 'admin'), bid, l3);
  const failing = new St.MemoryStorage(); let n = 0; const put = failing.put.bind(failing);
  failing.put = async (k, b, c) => { if (++n === 2) throw new Error('disk full'); return put(k, b, c); };
  await denied(U.submitWorkWithFiles(db, failing, as('l3', 'learner'), aid, '', [f('a.txt', Buffer.from('1')), f('b.txt', Buffer.from('2'))], NOW), 503);
  assert.equal(failing.objects.size, 0, 'the first object was removed again');
  const mem = new St.MemoryStorage(), broken = {...db, batch: async () => { throw new Error('database down'); }};
  await assert.rejects(U.submitWorkWithFiles(broken, mem, as('l3', 'learner'), aid, '', [f('a.txt', Buffer.from('1'))], NOW), /database down/);
  assert.equal(mem.objects.size, 0, 'objects are deleted when the database refuses the submission');
  assert.equal((await pg.query("SELECT count(*)::int n FROM assignment_submissions WHERE student_id='l3'")).rows[0].n, 0);
});

test('learners have a storage quota', async () => {
  const mem = new St.MemoryStorage();
  for (let i = 0; i < 8; i++) await pg.exec(`INSERT INTO files(id,owner_id,context,context_id,name,mime,size,sha256,storage_key,created) VALUES ('q${i}','l3','assignment_submission','none','old${i}.pdf','application/pdf',26214400,'x','submissions/qq/qq/q${i}',1)`);
  await denied(U.submitWorkWithFiles(db, mem, as('l3', 'learner'), aid, '', [f('big.txt', Buffer.alloc(100, 65))], NOW), 409);
  assert.equal((await U.submitWorkWithFiles(db, mem, as('l3', 'learner'), aid, 'text is not counted', [], NOW)).attempt, 1);
  await pg.exec("UPDATE files SET deleted_at=1 WHERE id LIKE 'q%'");
});

test('attachment metadata is exposed to the owner and the reviewer, never the storage key', async () => {
  const mine = (await L.availableAssignments(db, as('l1', 'learner'), NOW)).find(a => a.id === aid);
  assert.deepEqual(mine.latest.files.map(x => x.name), ['folders.png', 'note.txt']);
  assert.ok(!JSON.stringify(mine).includes('storage_key') && !JSON.stringify(mine).includes('submissions/'));
  const q = await L.reviewQueue(db, as('t1', 'trainer')), sub = await L.submissionDetail(db, as('t1', 'trainer'), q.find(x => x.student === 'Name l1').id);
  assert.equal(sub.files.length, 2); assert.ok(!JSON.stringify(sub.files).includes('submissions/'));
});

test('downloads are authorised per file: owner, the reviewing trainer and administrators only', async () => {
  const mem = new St.MemoryStorage();
  const sub = await U.submitWorkWithFiles(db, mem, as('l2', 'learner'), (await (async () => { const a2 = (await L.createAssignment(db, as('t1', 'trainer'), {courseId: 'c1', week: 2, title: 'Week 2 task', brief: 'Describe what you learned about email safety.', rubric: [{criterion: 'Accuracy', weight: 50}, {criterion: 'Clarity', weight: 50}]})).id; await L.submitAssignmentForReview(db, as('t1', 'trainer'), a2); await L.approveAssignment(db, as('a1', 'admin'), a2); await L.publishAssignment(db, as('t1', 'trainer'), a2); return a2; })()), '', [f('essay.pdf', pdf(50))], NOW + 10 * DAY);
  const id = sub.files[0].id;
  const open = (u, role, st = mem) => U.openFile(db, st, u ? as(u, role) : null, id);
  const own = await open('l2', 'learner');
  assert.deepEqual([own.name, own.mime, own.inline, own.bytes.length], ['essay.pdf', 'application/pdf', false, pdf(50).length]);
  assert.ok((await open('a1', 'admin')).bytes.length > 0);
  assert.equal((await pg.query("SELECT count(*)::int n FROM audit WHERE action='file-download'")).rows[0].n, 1, 'staff downloads are audited, the owner opening their own file is not');
  assert.ok((await open('t1', 'trainer')).bytes.length > 0);
  await denied(open(null), 403);
  for (const [u, r] of [['l1', 'learner'], ['l3', 'learner'], ['t2', 'trainer'], ['c1', 'counsellor']]) await denied(open(u, r), 404);
  await denied(U.openFile(db, mem, as('l2', 'learner'), 'no-such-file'), 404);
  await denied(U.openFile(db, null, as('l2', 'learner'), id), 503);
  await denied(open('l2', 'learner', new St.MemoryStorage()), 404);                                           // object missing from storage
  await pg.exec(`UPDATE files SET deleted_at=1 WHERE id='${id}'`);
  await denied(open('l2', 'learner'), 404);
  const png1 = (await pg.query("SELECT id FROM files WHERE name='folders.png'")).rows[0].id;
  const mem2 = new St.MemoryStorage(); const row = (await pg.query("SELECT storage_key FROM files WHERE id=$1", [png1])).rows[0]; await mem2.put(row.storage_key, new Uint8Array(png()), 'image/png');
  assert.equal((await U.openFile(db, mem2, as('l1', 'learner'), png1)).inline, true, 'only images may be shown inline');
});
