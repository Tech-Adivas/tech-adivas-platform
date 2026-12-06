// The TCPS website runs as the restricted role adivas_tcps (gcp/scripts/grant-tcps-role.mjs, docs/adivas/31-TCPS-DB-ROLE.md).
// Applies every migration to an in-process PostgreSQL, creates the role, runs the grant script, then works as that role.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
import {btree_gist} from '@electric-sql/pglite/contrib/btree_gist';
import {loadLib} from './load-ts.mjs';
import {GRANTS, applyGrants, checkGrants, problems, applyStatements} from '../gcp/scripts/grant-tcps-role.mjs';

const pg = new PGlite({extensions: {btree_gist}});
await pg.exec('CREATE ROLE adivas_app LOGIN NOSUPERUSER; CREATE ROLE adivas_tcps LOGIN NOSUPERUSER');
for (const f of readdirSync('gcp/migrations').filter(x => x.endsWith('.sql')).sort()) await pg.exec(readFileSync('gcp/migrations/' + f, 'utf8'));
// The worst starting point: the role was granted what adivas_app has (deployment guide), plus default privileges for new tables.
await pg.exec('GRANT USAGE, CREATE ON SCHEMA public TO adivas_tcps; GRANT ALL ON ALL TABLES IN SCHEMA public TO adivas_tcps; GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO adivas_tcps; ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO adivas_tcps');
await pg.exec('CREATE TABLE IF NOT EXISTS schema_migrations(id TEXT PRIMARY KEY, hash TEXT NOT NULL, applied BIGINT NOT NULL)');   // created by db-job.mjs migrate, not by a migration
const q = async s => (await pg.query(s)).rows, exec = s => pg.exec(s);
const log = () => {};
const mods = await (await loadLib(['rbac', 'mailer', 'site', 'outbox', 'enquiry', 'notifications', 'verify', 'validate', 'invalid', 'leads', 'sites', 'taxonomy']))('leads');

test('check fails before apply, apply makes check pass, and apply is idempotent', async () => {
  await assert.rejects(checkGrants(q, 'adivas_tcps', log), /does not match/);
  await applyGrants(q, exec, 'adivas_tcps', log);
  await checkGrants(q, 'adivas_tcps', log);
  await applyGrants(q, exec, 'adivas_tcps', log);
  assert.deepEqual(await problems(q), []);
});
test('a missing role is reported, not created', async () => {
  assert.match((await problems(q, 'nobody_here'))[0], /does not exist/);
});
test('a table added later is not granted, and check notices an extra grant', async () => {
  await pg.exec('CREATE TABLE later_table(id text); ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO adivas_tcps; CREATE TABLE later_two(id text)');   // as the owner, with a default privilege present again
  assert.ok((await problems(q)).some(p => p.startsWith('later_two')));
  await applyGrants(q, exec, 'adivas_tcps', log);
  assert.deepEqual(await problems(q), []);
  await pg.exec('CREATE TABLE later_three(id text)');
  assert.deepEqual(await problems(q), [], 'default privileges were removed, so a newer table is not granted');
  await pg.exec('GRANT SELECT ON students TO adivas_tcps');
  assert.ok((await problems(q)).some(p => p.startsWith('students: unexpected SELECT')));
  await pg.exec('REVOKE SELECT ON students FROM adivas_tcps');
});
test('the statements never create or alter a password and always revoke before granting', async () => {
  const s = await applyStatements(q);
  assert.ok(!s.some(x => /PASSWORD|CREATE ROLE/i.test(x)));
  assert.ok(s.filter(x => /ALTER ROLE/i.test(x)).every(x => /^ALTER ROLE \S+ NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS$/.test(x)), 'role attributes are only ever removed');
  assert.ok(s.findIndex(x => /^REVOKE ALL ON ALL TABLES/.test(x)) < s.findIndex(x => /^GRANT SELECT/.test(x)));
  assert.ok(s.some(x => /REVOKE CREATE ON SCHEMA public/.test(x)));
});

const as = async fn => { await pg.exec('SET ROLE adivas_tcps'); try { return await fn(); } finally { await pg.exec('RESET ROLE'); } };
const denied = (fn, re = /permission denied/) => as(() => assert.rejects(fn(), re));

test('as adivas_tcps: the whole TCPS enquiry path works through the real createLead code', async () => {
  await pg.exec("INSERT INTO courses(id,title,category,summary,duration,fee,weeks,active) VALUES('dca','DCA','x','x','1',0,24,1) ON CONFLICT DO NOTHING");
  await pg.exec("INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role,active) VALUES('c1','Anand','c1@x.test','9000000001','M','h','s',1,'counsellor',1)");
  const exec1 = (sql, values) => { let n = 0; return pg.query(sql.replace(/'(?:''|[^'])*'|"(?:""|[^"])*"|\?/g, m => m === '?' ? '$' + (++n) : m), values); };   // the app's ? placeholders
  const make = (sql, values) => ({bind: (...v) => make(sql, v), first: async () => (await exec1(sql, values)).rows[0] ?? null, all: async () => ({results: (await exec1(sql, values)).rows}), run: async () => ({meta: {changes: (await exec1(sql, values)).affectedRows ?? 0}, success: true})});
  const db = {prepare: sql => make(sql, [])};
  const input = {name: 'Prospect One', phone: '9876543210', consent: true, requestType: 'fee_request', courseId: 'dca', email: 'p1@x.test'};
  await as(async () => {
    await mods.createLead(db, input, {site: 'tcps'});
    await mods.createLead(db, {...input, message: 'again'}, {site: 'tcps'});   // a repeat takes the UPDATE path
    await db.prepare('INSERT INTO limits(key,count,until) VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET count=limits.count+1').bind('k', 1).run();
    assert.equal((await db.prepare('SELECT count FROM limits WHERE key=?').bind('k').first()).count, 1);
  });
  const lead = (await q("SELECT * FROM leads WHERE name='Prospect One'"))[0];
  assert.equal(lead.site, 'tcps'); assert.equal(lead.owner_id, null, 'the TCPS service does not route');
  assert.match(lead.message, /again/);
  assert.equal((await q("SELECT count(*)::int n FROM leads WHERE name='Prospect One'"))[0].n, 1);
  assert.equal((await q("SELECT count(*)::int n FROM email_outbox WHERE dedupe_key='lead:" + lead.id + "'"))[0].n, 1);
  assert.equal((await q("SELECT count(*)::int n FROM notifications"))[0].n, 0, 'no counsellor notification written by the restricted role');
  // the scheduled job (full role) routes it afterwards
  assert.equal(await mods.routeTcpsLeads(db), 1);
  assert.equal((await q("SELECT owner_id FROM leads WHERE id='" + lead.id + "'"))[0].owner_id, 'c1');
  assert.equal(await mods.routeTcpsLeads(db), 0);
});
test('as adivas_tcps: fees can be read (amounts only)', async () => {
  await pg.exec("INSERT INTO course_fees(course_id,amount) SELECT 'dca',1000 WHERE NOT EXISTS (SELECT 1 FROM course_fees WHERE course_id='dca')").catch(() => {});
  await as(async () => { await pg.query('SELECT course_id,amount FROM course_fees'); await pg.query('SELECT id,title FROM courses'); });
  await denied(() => pg.query('SELECT * FROM course_fees'));
});
test('as adivas_tcps: everything else is refused', async () => {
  for (const sql of [
    'SELECT 1 FROM students', 'SELECT 1 FROM sessions', 'SELECT 1 FROM guardianships', 'SELECT 1 FROM audit', 'SELECT 1 FROM notifications', 'SELECT 1 FROM schema_migrations',
    "DELETE FROM audit", "INSERT INTO audit(id,actor,role,action,resource,created) VALUES('a','u','r','x','y',1)",
    "UPDATE leads SET status='lost'", "UPDATE leads SET owner_id='c1'", 'DELETE FROM leads', 'SELECT name,phone FROM leads', 'SELECT * FROM leads', 'TRUNCATE leads',
    'SELECT * FROM course_fees', 'UPDATE course_fees SET amount=1', 'INSERT INTO course_fees(course_id,amount) VALUES(\'x\',1)', 'DELETE FROM limits', 'DELETE FROM email_outbox',
    'SELECT last_value FROM audit_seq_seq', "SELECT nextval('audit_seq_seq')",
    'DROP TABLE leads', 'ALTER TABLE leads ADD COLUMN x int', 'CREATE TABLE evil(id int)', 'CREATE ROLE evil', 'GRANT SELECT ON students TO PUBLIC',
  ]) await denied(() => pg.exec(sql), /permission denied|must be owner|must have|permission/i);
});
test('every grant in the list is exercised: the list names only tables and columns that exist and nothing is DELETE', async () => {
  const have = await q("SELECT table_name t, column_name c FROM information_schema.columns WHERE table_schema='public'");
  for (const [t, spec] of Object.entries(GRANTS)) for (const [p, cols] of Object.entries(spec)) { assert.ok(['SELECT', 'INSERT', 'UPDATE'].includes(p)); if (cols !== '*') for (const c of cols) assert.ok(have.some(h => h.t === t && h.c === c), t + '.' + c); }
});
