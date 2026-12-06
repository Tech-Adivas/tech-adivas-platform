// Resolves {{...}} tokens in course text against the generated facts and the generated retail database, so every figure a lesson, lab or
// question quotes is computed from the datasets learners download, never typed by hand.
//   {{inr:all.sales}}       ₹90,39,981.35      {{inr0:path}}  ₹90,39,981 (nearest rupee)
//   {{n:all.orders}}        2,967              {{pct:all.margin_pct}}  22.42%       {{raw:path}}  the value unchanged
//   {{sql:key}} / {{sqlinr:key}} / {{sqln:key}}   the first value of the first row of the query named `key` in content/da/src/sql-keys/*.json
import {readFileSync, readdirSync, existsSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';

export const DATA = 'content/datasets/data-analytics-power-bi';
export const facts = JSON.parse(readFileSync(`${DATA}/facts.json`, 'utf8'));
const inGrouping = (s) => { const [i, d] = s.split('.'); const neg = i.startsWith('-'), digits = i.replace('-', ''); const last3 = digits.slice(-3), rest = digits.slice(0, -3); const g = rest ? rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',') + ',' + last3 : last3; return (neg ? '-' : '') + g + (d !== undefined ? '.' + d : ''); };
export const inr = (v, dp = 2) => '₹' + inGrouping(Number(v).toFixed(dp));
export const num = v => inGrouping(String(Math.round(Number(v))));
const at = (path) => path.split('.').reduce((o, k) => (o === undefined || o === null ? undefined : o[k]), facts);

let pg = null;
export async function db() {
  if (pg) return pg;
  pg = new PGlite();
  await pg.exec(readFileSync(`${DATA}/sql/retail_inserts.sql`, 'utf8'));
  return pg;
}
export function sqlKeys() {
  const dir = 'content/da/src/sql-keys', out = {};
  if (existsSync(dir)) for (const f of readdirSync(dir).filter(f => f.endsWith('.json'))) Object.assign(out, JSON.parse(readFileSync(`${dir}/${f}`, 'utf8')));
  return out;
}
const cache = new Map();
async function sqlValue(key, keys) {
  if (cache.has(key)) return cache.get(key);
  const sql = keys[key]; if (!sql) throw new Error(`unknown sql key "${key}" (define it in content/da/src/sql-keys/*.json)`);
  const r = await (await db()).query(sql), row = r.rows[0]; if (!row) throw new Error(`sql key "${key}" returned no rows`);
  const v = Object.values(row)[0]; cache.set(key, v); return v;
}

const TOKEN = /\{\{\s*([a-z0-9]+):([^}]+?)\s*\}\}/gi;
export const hasTokens = s => typeof s === 'string' && s.includes('{{');
/** Replaces every token in a string; throws with the offending token when one cannot be resolved. */
export async function resolve(str, keys = sqlKeys()) {
  const parts = []; let last = 0, m; TOKEN.lastIndex = 0;
  while ((m = TOKEN.exec(str))) {
    parts.push(str.slice(last, m.index)); last = m.index + m[0].length;
    const [, kind, arg] = m; let out;
    if (kind.startsWith('sql')) { const v = await sqlValue(arg.trim(), keys); out = kind === 'sqlinr' ? inr(v) : kind === 'sqln' ? num(v) : String(v); if (!['sql', 'sqlinr', 'sqln'].includes(kind)) throw new Error('bad token ' + m[0]); }
    else {
      const v = at(arg.trim()); if (v === undefined || typeof v === 'object') throw new Error(`unknown fact "${arg}" in ${m[0]}`);
      out = kind === 'inr' ? inr(v) : kind === 'inr0' ? inr(v, 0) : kind === 'n' ? num(v) : kind === 'pct' ? Number(v).toFixed(2) + '%' : kind === 'raw' ? String(v) : (() => { throw new Error('bad token ' + m[0]); })();
    }
    parts.push(out);
  }
  parts.push(str.slice(last)); return parts.join('');
}
/** Deep-resolves every string inside a JSON value. */
export async function resolveDeep(v, keys = sqlKeys()) {
  if (typeof v === 'string') return hasTokens(v) ? resolve(v, keys) : v;
  if (Array.isArray(v)) { const o = []; for (const x of v) o.push(await resolveDeep(x, keys)); return o; }
  if (v && typeof v === 'object') { const o = {}; for (const [k, x] of Object.entries(v)) o[k] = await resolveDeep(x, keys); return o; }
  return v;
}
/** Runs a read-only SQL example on the retail database and renders up to `max` rows as an aligned text table (for lesson "expected result"). */
export async function runExample(sql, max = 8) {
  if (!/^\s*(with|select)\b/i.test(sql) || /;\s*\S/.test(sql.trim().replace(/;$/, ''))) throw new Error('an "@run" example must be a single SELECT or WITH query');
  const r = await (await db()).query(sql.trim().replace(/;$/, '')), cols = r.fields.map(f => f.name), rows = r.rows.slice(0, max).map(x => cols.map(c => { const v = x[c]; return v instanceof Date ? v.toISOString().slice(0, 10) : v === null ? 'NULL' : String(v); }));
  const w = cols.map((c, i) => Math.max(c.length, ...rows.map(x => x[i].length)));
  const line = a => a.map((x, i) => x.padEnd(w[i])).join(' | ').trimEnd();
  return [line(cols), w.map(n => '-'.repeat(n)).join('-+-'), ...rows.map(line), r.rows.length > max ? `(${r.rows.length} rows; first ${max} shown)` : `(${r.rows.length} row${r.rows.length === 1 ? '' : 's'})`].join('\n');
}
