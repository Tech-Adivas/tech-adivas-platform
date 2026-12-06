// READ-ONLY data check for the retired placement, resume, Skill Passport and recruiter features.
//
//   node gcp/scripts/placement-data-check.mjs            (uses the usual PGHOST, PGUSER, PGDATABASE, PGPASSWORD)
//   SHOW_EMAILS=1 node gcp/scripts/placement-data-check.mjs   (shows recruiter emails unmasked; leave off unless you must contact them)
//
// It changes nothing: the whole run is ONE transaction that PostgreSQL itself marks READ ONLY, so even a mistake in this file cannot
// write, update or delete. It reads only these columns (so the database user needs SELECT on these columns only, see
// docs/adivas/12-PLACEMENT-DATA-CHECK-RUNBOOK.md): it never reads password hashes, resume text, notes, headlines, evidence or employer contacts.
// It prints counts, dates and ids only. It never prints a resume, an interview turn, a note, a headline,
// an employer contact, an application note or any other free text. Emails are masked unless SHOW_EMAILS=1.
// Run it against the live database only through a one-off job with a read-only database user, after a backup exists.
// Output is meant to be pasted into docs/adivas/11-PLACEMENT-REMOVAL-INVENTORY.md section K.
import {Pool} from 'pg';

const pool = new Pool({max: 1, connectionTimeoutMillis: 10000});
const now = Date.now(), DAY = 86400000, SHOW = process.env.SHOW_EMAILS === '1';
const iso = ms => (ms == null ? '-' : new Date(Number(ms)).toISOString().slice(0, 10));
const mask = e => { const [u = '', d = ''] = String(e || '').split('@'); return u.slice(0, 1) + '***@' + d; };
const out = [];
const say = (...a) => { out.push(a.join(' ')); console.log(...a); };

let client;
try {
  client = await pool.connect();
  await client.query('BEGIN READ ONLY');
  await client.query("SET LOCAL statement_timeout = '15s'");
  const q = async (sql, p = []) => (await client.query(sql, p)).rows;
  const one = async (sql, p = []) => (await q(sql, p))[0] || {};
  const has = async t => !!(await one('SELECT to_regclass($1) AS r', ['public.' + t])).r;

  say('PLACEMENT DATA CHECK (read only) -', new Date(now).toISOString());
  say('Database:', (await one('SELECT current_database() AS d')).d, '| transaction read only:', (await one('SHOW transaction_read_only')).transaction_read_only);

  // ---------- A. what each table holds ----------
  // For every table that is linked to a learner: rows, distinct learners, how many of those learners are school-age (audience = school),
  // and the oldest and newest record.
  const learnerTables = [
    ['placement_profiles', 'user_id', 'updated', 'Placement profile (headline, preferences, consent)'],
    ['job_applications', 'user_id', 'created', 'Job application (learner note, staff note, contact-sharing choice)'],
    ['placement_outcomes', 'user_id', 'created', 'Placement outcome (employer, role, start date, evidence). NOT covered by erase or export today'],
    ['resumes', 'student_id', 'updated', 'Resume (free text written by the learner)'],
    ['passport_shares', 'user_id', 'created', 'Skill Passport share link (hashed token, course list)'],
  ];
  say('\n== A. Learner-linked tables');
  for (const [t, col, dateCol, label] of learnerTables) {
    if (!await has(t)) { say(`${t}: table not found`); continue; }
    const r = await one(`SELECT count(*)::int AS n, count(DISTINCT x.${col})::int AS learners,
        count(DISTINCT x.${col}) FILTER (WHERE s.audience = 'school')::int AS school_age,
        min(x.${dateCol}) AS oldest, max(x.${dateCol}) AS newest
      FROM ${t} x LEFT JOIN students s ON s.id = x.${col}`);
    say(`${t}: ${r.n} rows | ${r.learners} learners (${r.school_age} school-age) | ${iso(r.oldest)} to ${iso(r.newest)} | ${label}`);
  }
  if (await has('job_applications')) {
    const r = await one('SELECT count(*) FILTER (WHERE share_contact = 1)::int AS shared FROM job_applications');
    say(`  applications where the learner chose to share email and phone with an employer: ${r.shared}`);
    for (const x of await q('SELECT status, count(*)::int AS n FROM job_applications GROUP BY status ORDER BY status')) say(`  applications ${x.status}: ${x.n}`);
  }
  if (await has('placement_outcomes')) {
    const r = await one(`SELECT count(*) FILTER (WHERE verified_by IS NOT NULL)::int AS verified, count(*) FILTER (WHERE learner_confirmed_at IS NOT NULL)::int AS confirmed, count(*) FILTER (WHERE voided_at IS NOT NULL)::int AS voided FROM placement_outcomes`);
    say(`  outcomes verified by a second person: ${r.verified}; confirmed by the learner: ${r.confirmed}; voided: ${r.voided}`);
  }
  if (await has('passport_shares')) {
    const r = await one('SELECT count(*) FILTER (WHERE revoked_at IS NULL AND expires > $1)::int AS live FROM passport_shares', [now]);
    say(`  share links still valid by date (they now answer 410, whatever the date): ${r.live}`);
  }

  // ---------- B. employer side (third-party personal data) ----------
  say('\n== B. Employer-side tables');
  if (await has('employers')) {
    const r = await one('SELECT count(*)::int AS n, count(*) FILTER (WHERE public_listing = 1)::int AS listed, min(created) AS oldest, max(created) AS newest FROM employers');
    say(`employers: ${r.n} rows | ${r.listed} were publicly listed | ${iso(r.oldest)} to ${iso(r.newest)} | each row may hold an employer contact name and email (personal data of the employer's staff; the check does not read them)`);
    for (const x of await q('SELECT status, count(*)::int AS n FROM employers GROUP BY status ORDER BY status')) say(`  employers ${x.status}: ${x.n}`);
  }
  if (await has('opportunities')) {
    const r = await one('SELECT count(*)::int AS n, min(created) AS oldest, max(created) AS newest FROM opportunities');
    say(`opportunities: ${r.n} rows | ${iso(r.oldest)} to ${iso(r.newest)}`);
    for (const x of await q('SELECT status, count(*)::int AS n FROM opportunities GROUP BY status ORDER BY status')) say(`  openings ${x.status}: ${x.n}`);
  }

  // ---------- C. recruiter accounts ----------
  say('\n== C. Recruiter accounts (they can no longer sign in once the password is right)');
  const rec = await q(`SELECT s.id, s.email, s.active, s.created, s.invited_at, s.activated_at,
      EXISTS (SELECT 1 FROM employer_users eu WHERE eu.user_id = s.id) AS linked,
      (SELECT max(expires) FROM sessions WHERE student_id = s.id) AS last_session_expiry
    FROM students s WHERE s.role = 'recruiter' ORDER BY s.created`);
  say(`accounts with role recruiter: ${rec.length} (${rec.filter(r => r.active).length} active)`);
  for (const r of rec) say(`  ${r.id} | ${SHOW ? r.email : mask(r.email)} | active=${r.active} | created ${iso(r.created)} | activated ${iso(r.activated_at)} | last session ${iso(r.last_session_expiry)} | employer link: ${r.linked ? 'yes' : 'none'}`);
  if (await has('employer_users')) say(`employer_users links: ${(await one('SELECT count(*)::int AS n FROM employer_users')).n}`);
  const roles = await q('SELECT role, count(*)::int AS n FROM students GROUP BY role ORDER BY role');
  say('all account roles:', roles.map(r => `${r.role}=${r.n}`).join(', '));

  // ---------- D. things that point at the retired features ----------
  say('\n== D. Related records');
  const perm = await one(`SELECT count(*)::int AS n, count(DISTINCT user_id)::int AS people FROM user_permissions WHERE permission = 'placement.manage'`);
  say(`explicit placement.manage grants: ${perm.n} (${perm.people} people). These no longer do anything.`);
  const nt = await one(`SELECT count(*)::int AS n, count(*) FILTER (WHERE read_at IS NULL)::int AS unread FROM notifications WHERE kind LIKE 'placement%'`);
  say(`notifications about placement: ${nt.n} (${nt.unread} unread)`);
  const au = await one(`SELECT count(*)::int AS n FROM audit WHERE action ~* '(placement|employer|opening|passport|recruit|resume|application)'`);
  say(`audit entries about these features: ${au.n}. The audit log is a tamper-evident chain: do not delete these.`);

  // ---------- E. the kept mock interview and its 90-day promise ----------
  say('\n== E. AI mock interview (kept)');
  if (await has('interview_sessions')) {
    const r = await one('SELECT count(*)::int AS n, count(*) FILTER (WHERE created < $1)::int AS older FROM interview_sessions', [now - 90 * DAY]);
    const t = await one('SELECT count(*)::int AS n FROM interview_turns');
    say(`interview sessions: ${r.n}; turns: ${t.n}; sessions older than 90 days: ${r.older}. The privacy notice promises deletion after 90 days, so this should be 0.`);
  }

  // ---------- F. how many different people are affected ----------
  say('\n== F. People affected');
  const ids = ['SELECT user_id AS id FROM placement_profiles', 'SELECT user_id FROM job_applications', 'SELECT user_id FROM placement_outcomes', 'SELECT student_id FROM resumes', 'SELECT user_id FROM passport_shares'];
  const live = []; for (const sql of ids) if (await has(sql.split(' FROM ')[1])) live.push(sql);
  if (live.length) {
    const r = await one(`SELECT count(*)::int AS people, count(*) FILTER (WHERE s.audience = 'school')::int AS school_age FROM (${live.join(' UNION ')}) u LEFT JOIN students s ON s.id = u.id`);
    say(`distinct learners with any retired-feature record: ${r.people} (${r.school_age} school-age)`);
  }
  await client.query('ROLLBACK');   // nothing to commit; read-only
  say('\nDone. No data was changed.');
} catch (e) {
  console.error('Data check failed:', e instanceof Error ? e.message : 'unknown');
  process.exitCode = 1;
} finally {
  try { await client?.query('ROLLBACK'); } catch { /* already closed */ }
  client?.release();
  await pool.end();
}
