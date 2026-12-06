// Test-only adapter giving PGlite the same prepare().bind().first/all/run + batch() surface as lib/platform.ts.
import {readFileSync, readdirSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
import {btree_gist} from '@electric-sql/pglite/contrib/btree_gist';

const parameterise = sql => { let n = 0; return sql.replace(/'(?:''|[^'])*'|"(?:""|[^"])*"|\?/g, m => (m === '?' ? '$' + ++n : m)); };

export async function newDb({upTo} = {}) {
  const pg = new PGlite({extensions: {btree_gist}});
  for (const f of readdirSync('gcp/migrations').filter(x => x.endsWith('.sql')).sort()) {
    if (upTo && f > upTo) break;
    await pg.exec(readFileSync('gcp/migrations/' + f, 'utf8'));
  }
  const stmt = (sql, vals = []) => ({
    sql, vals,
    bind: (...v) => stmt(sql, v),
    first: async () => (await pg.query(parameterise(sql), vals)).rows[0] ?? null,
    all: async () => ({results: (await pg.query(parameterise(sql), vals)).rows}),
    run: async () => ({meta: {changes: (await pg.query(parameterise(sql), vals)).affectedRows ?? 0}}),
  });
  const db = {
    prepare: sql => stmt(sql),
    batch: async list => pg.transaction(async tx => { const out = []; for (const s of list) { const r = await tx.query(parameterise(s.sql), s.vals); out.push({meta: {changes: r.affectedRows ?? 0}, success: true}); } return out; }),
  };
  return {db, pg};
}
