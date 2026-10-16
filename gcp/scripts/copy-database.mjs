// One-off data copy between two Cloud SQL instances that already have the SAME schema (run the migration job against the target first).
// Used for the 12 Oct 2026 move off the free-trial instance. It refuses to run if the target already holds data, copies in foreign-key
// order inside one transaction on the target (all or nothing), and fails unless every table's row count matches afterwards.
// Env: SRC_HOST SRC_USER SRC_PASSWORD SRC_DB  DST_HOST DST_USER DST_PASSWORD DST_DB
import pg from 'pg';
const {Pool} = pg;
const mk = p => new Pool({host: process.env[p + '_HOST'], user: process.env[p + '_USER'], password: process.env[p + '_PASSWORD'], database: process.env[p + '_DB'], max: 1});
const src = mk('SRC'), dst = mk('DST');
const q = async (pool, sql, args = []) => (await pool.query(sql, args)).rows;
const quote = s => '"' + s.replace(/"/g, '""') + '"';
try {
  const tables = (await q(dst, "SELECT table_name FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE' AND table_name<>'schema_migrations'")).map(r => r.table_name);
  const fks = await q(dst, "SELECT c.conrelid::regclass::text AS child, c.confrelid::regclass::text AS parent FROM pg_constraint c WHERE c.contype='f' AND c.connamespace='public'::regnamespace");
  const after = new Map(tables.map(t => [t, new Set()]));
  for (const f of fks) if (f.child !== f.parent && after.has(f.child) && after.has(f.parent)) after.get(f.child).add(f.parent);
  const order = [], done = new Set();
  while (order.length < tables.length) {
    const ready = tables.filter(t => !done.has(t) && [...after.get(t)].every(p => done.has(p)));
    if (!ready.length) throw new Error('Cyclic foreign keys: ' + tables.filter(t => !done.has(t)).join(','));
    for (const t of ready) { order.push(t); done.add(t); }
  }
  for (const t of tables) if (Number((await q(dst, `SELECT count(*)::int AS n FROM ${quote(t)}`))[0].n) > 0) throw new Error(`Target table ${t} is not empty; refusing to copy`);
  const seqs = await q(dst, "SELECT sequence_name FROM information_schema.sequences WHERE sequence_schema='public'");
  if (seqs.length) throw new Error('Sequences exist (' + seqs.map(s => s.sequence_name).join(',') + '); this tool does not copy them');
  const client = await dst.connect();
  const counts = [];
  try {
    await client.query('BEGIN');
    for (const t of order) {
      const cols = (await client.query("SELECT column_name FROM information_schema.columns WHERE table_schema='public' AND table_name=$1 AND is_generated='NEVER' AND is_identity='NO' ORDER BY ordinal_position", [t])).rows.map(r => r.column_name);   // same connection: the pool has only one
      const rows = await q(src, `SELECT ${cols.map(quote).join(',')} FROM ${quote(t)}`);
      for (let i = 0; i < rows.length; i += 200) {
        const batch = rows.slice(i, i + 200), args = [];
        const values = batch.map(r => '(' + cols.map(c => { args.push(r[c]); return '$' + args.length; }).join(',') + ')').join(',');
        await client.query(`INSERT INTO ${quote(t)} (${cols.map(quote).join(',')}) VALUES ${values}`, args);
      }
      counts.push([t, rows.length]);
    }
    for (const [t, n] of counts) { const m = Number((await client.query(`SELECT count(*)::int AS n FROM ${quote(t)}`)).rows[0].n); if (m !== n) throw new Error(`Count mismatch in ${t}: source ${n}, target ${m}`); }
    await client.query('COMMIT');
  } catch (e) { await client.query('ROLLBACK'); throw e; } finally { client.release(); }
  console.log('COPIED', counts.filter(([, n]) => n > 0).map(([t, n]) => `${t}=${n}`).join(' '));
  console.log('TABLES', tables.length, 'ROWS', counts.reduce((a, [, n]) => a + n, 0));
} catch (e) { console.error('COPY FAILED:', e.message); process.exitCode = 1; } finally { await src.end(); await dst.end(); }
