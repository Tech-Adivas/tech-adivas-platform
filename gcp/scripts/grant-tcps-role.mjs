// Gives the TCPS website's database role the least privilege it needs, and nothing else.
// The TCPS site (Cloud Run service adivas-tcps, APP_SURFACE=tcps) shares the database 'adivas_education' but must not be able to read learner or staff data,
// change leads after the fact, touch audit records, or alter the schema. Run by the migrator role (the table owner):
//   node gcp/scripts/grant-tcps-role.mjs check     read-only: prints the effective privileges and exits 1 if they differ from the list below
//   node gcp/scripts/grant-tcps-role.mjs apply     REVOKEs everything from the role on schema public, then GRANTs only the list below (one transaction, idempotent)
// The Cloud SQL user and its password are created outside (gcloud sql users create); this script never sets or prints a password.
// Connection: the standard PG* environment variables, like the other jobs (db-job.mjs). TCPS_ROLE overrides the role name (default adivas_tcps).
import {Pool} from 'pg';

export const ROLE = 'adivas_tcps';
const ALL = '*';
/** The complete list. SELECT/INSERT/UPDATE name columns (or ALL = every column). Anything not listed is revoked. No sequences, no functions, no DELETE/TRUNCATE/REFERENCES/TRIGGER anywhere. */
export const GRANTS = {
  // lib/public-fees.ts publicFees(): every TCPS course page reads the approved fee amounts.
  course_fees: {SELECT: ['course_id', 'amount']},
  // lib/leads.ts createLead(): validates the course id and reads its title for the staff e-mail (SELECT id / SELECT title FROM courses).
  courses: {SELECT: ['id', 'title']},
  // lib/security.ts limited(): POST /api/leads rate limiting (INSERT ... ON CONFLICT DO UPDATE, then SELECT count).
  limits: {SELECT: ALL, INSERT: ALL, UPDATE: ALL},
  // lib/leads.ts createLead(): INSERT of the new lead; open() duplicate lookup reads these columns; touch() updates a repeated request only in these columns.
  leads: {
    INSERT: ALL,
    SELECT: ['id', 'message', 'phone_norm', 'interest_course_id', 'status', 'request_type', 'priority', 'organisation', 'place', 'email', 'email_verified'],
    UPDATE: ['updated', 'message', 'request_type', 'priority', 'organisation', 'place', 'email_verified'],
  },
  // lib/verify.ts consumeEmailToken(): a form may carry an e-mail verification token; it is checked and marked used (UPDATE ... WHERE id,channel,target,verified_at,consumed).
  contact_verifications: {SELECT: ['id', 'channel', 'target', 'verified_at', 'consumed'], UPDATE: ['consumed']},
  // lib/enquiry.ts queueLeadEmails() + lib/outbox.ts queueEmail()/flushOutbox(): the staff notification and applicant confirmation e-mails.
  email_outbox: {SELECT: ALL, INSERT: ALL, UPDATE: ALL},
};
// Deliberately NOT needed: students, sessions, guardians (counsellor assignment moved to the scheduled job: lib/leads.ts routeTcpsLeads), notifications, audit (+audit_seq_seq), settings.
// /api/health?deep=1 reads audit privileges and so reports 503 for this role; the TCPS service uses plain /api/health (no database).
const PRIVS = ['SELECT', 'INSERT', 'UPDATE'];
const TABLE_ONLY = ['DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER'];
const ident = s => '"' + String(s).replace(/"/g, '""') + '"';
const lit = s => "'" + String(s).replace(/'/g, "''") + "'";

/** `q(sql)` returns rows. */
export async function tables(q) { return (await q("SELECT c.relname AS t FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relkind IN ('r','p') ORDER BY 1")).map(r => r.t); }
async function columns(q, t) { return (await q(`SELECT attname AS c FROM pg_attribute WHERE attrelid=${lit('public.' + ident(t))}::regclass AND attnum>0 AND NOT attisdropped ORDER BY attnum`)).map(r => r.c); }

export async function problems(q, role = ROLE) {
  const out = [];
  const r = (await q(`SELECT rolsuper,rolcreatedb,rolcreaterole,rolcanlogin,rolreplication,rolbypassrls FROM pg_roles WHERE rolname=${lit(role)}`))[0];
  if (!r) return ['The role ' + role + ' does not exist (create it with gcloud sql users create first).'];
  if (r.rolsuper || r.rolcreatedb || r.rolcreaterole || r.rolreplication || r.rolbypassrls) out.push('role has elevated attributes');
  const member = await q(`SELECT g.rolname FROM pg_auth_members m JOIN pg_roles g ON g.oid=m.roleid JOIN pg_roles u ON u.oid=m.member WHERE u.rolname=${lit(role)}`);
  for (const m of member) out.push('role is a member of ' + m.rolname + ' (inherits its privileges)');
  if ((await q(`SELECT has_schema_privilege(${lit(role)},'public','CREATE') AS c`))[0].c) out.push('role can CREATE in schema public');
  if (!(await q(`SELECT has_schema_privilege(${lit(role)},'public','USAGE') AS c`))[0].c) out.push('role has no USAGE on schema public');
  for (const t of await tables(q)) {
    const cols = await columns(q, t), spec = GRANTS[t] ?? {};
    for (const p of PRIVS) {
      const want = !spec[p] ? [] : spec[p] === ALL ? cols : spec[p];
      const have = [];
      for (const c of cols) if ((await q(`SELECT has_column_privilege(${lit(role)},${lit('public.' + ident(t))},${lit(c)},${lit(p)}) AS h`))[0].h) have.push(c);
      const extra = have.filter(c => !want.includes(c)), missing = want.filter(c => !have.includes(c));
      if (extra.length) out.push(`${t}: unexpected ${p} on ${extra.length === cols.length ? 'all columns' : extra.join(',')}`);
      if (missing.length) out.push(`${t}: missing ${p} on ${missing.join(',')}`);
    }
    for (const p of TABLE_ONLY) if ((await q(`SELECT has_table_privilege(${lit(role)},${lit('public.' + ident(t))},${lit(p)}) AS h`))[0].h) out.push(`${t}: unexpected ${p}`);
  }
  for (const s of await q("SELECT c.relname AS s FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relkind='S'"))
    for (const p of ['USAGE', 'SELECT', 'UPDATE']) if ((await q(`SELECT has_sequence_privilege(${lit(role)},${lit('public.' + ident(s.s))},${lit(p)}) AS h`))[0].h) out.push(`sequence ${s.s}: unexpected ${p}`);
  // Functions are executable by PUBLIC by default; only explicit grants to the role are reported (and revoked), never PUBLIC's.
  for (const f of await q(`SELECT p.oid::regprocedure::text AS f FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace, aclexplode(p.proacl) a, pg_roles g WHERE n.nspname='public' AND a.grantee=g.oid AND g.rolname=${lit(role)}`)) out.push('function ' + f.f + ': explicit EXECUTE grant');
  for (const d of await q(`SELECT d.oid FROM pg_default_acl d, aclexplode(d.defaclacl) a, pg_roles g WHERE a.grantee=g.oid AND g.rolname=${lit(role)}`)) out.push('a default privilege grants new objects to the role (' + d.oid + ')');
  if (!(await q(`SELECT has_database_privilege(${lit(role)},current_database(),'CONNECT') AS c`))[0].c) out.push('role cannot CONNECT to ' + 'the database');
  return out;
}

/** Statements `apply` runs, in order. Pure (needs only the table list), so the test can read them. */
export async function applyStatements(q, role = ROLE) {
  const R = ident(role), sql = [];
  // Cloud SQL creates a new user as a member of cloudsqlsuperuser with CREATEDB/CREATEROLE: strip both so the role starts with no inherited rights.
  sql.push(`ALTER ROLE ${R} NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS`);
  for (const m of await q(`SELECT g.rolname FROM pg_auth_members am JOIN pg_roles r ON r.oid=am.member JOIN pg_roles g ON g.oid=am.roleid WHERE r.rolname=${lit(role)}`)) sql.push(`REVOKE ${ident(m.rolname)} FROM ${R}`);
  sql.push(`REVOKE ALL ON ALL TABLES IN SCHEMA public FROM ${R}`, `REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM ${R}`, `REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM ${R}`, `REVOKE CREATE ON SCHEMA public FROM ${R}`);
  // New tables, sequences and functions must NOT reach this role: drop any default privilege that names it (for every owner that has one), and add none.
  for (const d of await q(`SELECT DISTINCT pg_get_userbyid(d.defaclrole) AS owner, d.defaclnamespace::int AS ns FROM pg_default_acl d, aclexplode(d.defaclacl) a, pg_roles g WHERE a.grantee=g.oid AND g.rolname=${lit(role)}`))
    for (const kind of ['TABLES', 'SEQUENCES', 'FUNCTIONS']) sql.push(`ALTER DEFAULT PRIVILEGES FOR ROLE ${ident(d.owner)}${d.ns ? ' IN SCHEMA public' : ''} REVOKE ALL ON ${kind} FROM ${R}`);
  sql.push(`GRANT USAGE ON SCHEMA public TO ${R}`);
  const existing = await tables(q);
  for (const [t, spec] of Object.entries(GRANTS)) {
    if (!existing.includes(t)) throw new Error('Table ' + t + ' does not exist; run the migrations first');
    const cols = await columns(q, t);
    for (const p of PRIVS) {
      if (!spec[p]) continue;
      if (spec[p] === ALL) { sql.push(`GRANT ${p} ON TABLE ${ident(t)} TO ${R}`); continue; }
      for (const c of spec[p]) if (!cols.includes(c)) throw new Error(`Column ${t}.${c} does not exist`);
      sql.push(`GRANT ${p} (${spec[p].map(ident).join(', ')}) ON TABLE ${ident(t)} TO ${R}`);
    }
  }
  return sql;
}

/** `exec(sql)` runs one statement; `q(sql)` returns rows. Both on one connection so BEGIN/COMMIT apply. */
export async function applyGrants(q, exec, role = ROLE, log = console.log) {
  const first = await problems(q, role);
  if (first[0]?.includes('does not exist')) throw new Error(first[0]);
  await exec('BEGIN');
  try { for (const s of await applyStatements(q, role)) await exec(s); await exec('COMMIT'); } catch (e) { await exec('ROLLBACK'); throw e; }
  const left = await problems(q, role);
  if (left.length) throw new Error('After apply the role still differs from the list: ' + left.join('; '));
  log(`Privileges of ${role} applied: ${Object.keys(GRANTS).length} tables, no sequences, no functions, no CREATE.`);
}

export async function checkGrants(q, role = ROLE, log = console.log) {
  const p = await problems(q, role);
  for (const [t, spec] of Object.entries(GRANTS)) log(`  ${t}: ` + PRIVS.filter(x => spec[x]).map(x => x + (spec[x] === ALL ? '' : '(' + spec[x].join(',') + ')')).join(' '));
  if (p.length) { for (const x of p) log('  PROBLEM ' + x); throw new Error(`${role} does not match the list (${p.length} problem(s))`); }
  log(`${role} matches the list exactly.`);
}

if (process.argv[1]?.endsWith('grant-tcps-role.mjs')) {
  const mode = process.argv[2], role = process.env.TCPS_ROLE || ROLE;
  const pool = new Pool({max: 1, connectionTimeoutMillis: 10000});
  try {
    if (!['check', 'apply'].includes(mode)) throw new Error('Use check or apply');
    const client = await pool.connect();
    try {
      const q = async s => (await client.query(s)).rows, exec = s => client.query(s);
      if (mode === 'check') { await exec('BEGIN READ ONLY'); try { await checkGrants(q, role); } finally { await exec('ROLLBACK'); } }
      else await applyGrants(q, exec, role);
    } finally { client.release(); }
  } catch (e) { console.error('Grant job failed:', e instanceof Error ? e.message : 'Unknown error'); process.exitCode = 1; } finally { await pool.end(); }
}
