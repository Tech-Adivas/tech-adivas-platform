// Regression: in production the web app runs as the limited role "adivas_app" (table privileges only, gcp/DEPLOYMENT.md), while migrations run as the table owner.
// A counter added by a migration (the audit table's "seq") was never granted to the app role, so every audited action failed with
// "permission denied for sequence audit_seq_seq" (MFA sign-in, approvals, invites). The other tests run as one superuser and cannot see that kind of gap.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
import {btree_gist} from '@electric-sql/pglite/contrib/btree_gist';

const files = readdirSync('gcp/migrations').filter(f => f.endsWith('.sql')).sort();
async function limitedDb(skip = () => false) {
  const db = new PGlite({extensions: {btree_gist}});
  await db.exec('CREATE ROLE adivas_app LOGIN NOSUPERUSER');
  for (const f of files) if (!skip(f)) await db.exec(readFileSync('gcp/migrations/' + f, 'utf8'));
  await db.exec('GRANT USAGE ON SCHEMA public TO adivas_app; GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO adivas_app;');   // exactly what the deployment guide grants
  await db.exec('SET ROLE adivas_app');
  return db;
}
const audit = db => db.query("INSERT INTO audit(id,actor,role,action,resource,created,detail) VALUES('t','u','admin','test','r',1,'{}'::jsonb)");

test('without the sequence grant the app role cannot write audit entries (the production failure)', async () => {
  const db = await limitedDb(f => f.startsWith('052_'));
  await assert.rejects(audit(db), /permission denied for sequence audit_seq_seq/);
});
test('with the grant migration the app role writes audit entries and holds the privileges the health check looks for', async () => {
  const db = await limitedDb();
  await audit(db);
  const p = await db.query("SELECT has_table_privilege(current_user,'audit','INSERT') AS ins, has_sequence_privilege(current_user,'audit_seq_seq','USAGE') AS seq");
  assert.deepEqual([p.rows[0].ins, p.rows[0].seq], [true, true]);
});
test('a counter created by a later migration is granted to the app role automatically (default privileges)', async () => {
  const db = new PGlite({extensions: {btree_gist}});
  await db.exec('CREATE ROLE adivas_app LOGIN NOSUPERUSER');
  for (const f of files) await db.exec(readFileSync('gcp/migrations/' + f, 'utf8'));
  await db.exec('CREATE TABLE later_counter (n bigserial PRIMARY KEY, v text); GRANT USAGE ON SCHEMA public TO adivas_app; GRANT SELECT, INSERT ON later_counter TO adivas_app; SET ROLE adivas_app');
  await db.query("INSERT INTO later_counter(v) VALUES('x')");
});
