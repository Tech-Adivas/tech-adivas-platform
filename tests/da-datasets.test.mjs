// The synthetic retail data and every figure the course quotes: recomputed independently in SQL (the same scripts learners run) and compared with facts.json.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
import {MODULES, check, build, COMPONENTS, LABS, ASSESSMENTS} from '../scripts/da/plan.mjs';

const D = 'content/datasets/data-analytics-power-bi', facts = JSON.parse(readFileSync(`${D}/facts.json`, 'utf8'));
const pg = new PGlite(); await pg.exec(readFileSync(`${D}/sql/retail_inserts.sql`, 'utf8'));
const one = async sql => Object.values((await pg.query(sql)).rows[0])[0];
const AMOUNT = 'quantity * unit_price * (100 - discount_pct) / 100.0', S_AMOUNT = 's.quantity * s.unit_price * (100 - s.discount_pct) / 100.0';

test('the lesson plan reconciles: 9 modules, 12 weeks of 7.5 hours, 90 hours, 30 theory + 60 practical', () => {
  assert.deepEqual(check(), []);
  assert.equal(MODULES.length, 9); assert.equal(MODULES.reduce((a, m) => a + m.hours, 0), 90);
  assert.equal(MODULES.reduce((a, m) => a + m.theory, 0), 30); assert.equal(MODULES.reduce((a, m) => a + m.practical, 0), 60);
  assert.deepEqual(MODULES.map(m => m.hours), [6, 12, 12, 14, 18, 10, 6, 4, 8]);
  const {weeks, lessons} = build(); assert.equal(weeks.length, 12); assert.ok(weeks.every(w => w.minutes === 450));
  assert.equal(new Set(lessons.map(l => l.id)).size, lessons.length, 'lesson ids are unique');
  assert.ok(lessons.every(l => !l.straddles), 'no lesson runs across a week boundary');
});

test('the weighted assessment framework adds up to 100% and every graded item exists', () => {
  assert.equal(COMPONENTS.reduce((a, c) => a + c.weight, 0), 100);
  assert.deepEqual(COMPONENTS.map(c => c.weight), [20, 20, 25, 25, 10]);
  const codes = new Set([...LABS.map(l => l.code), ...ASSESSMENTS.map(a => a.code), 'DA-VIVA']);
  assert.ok(codes.size >= 21); for (const c of COMPONENTS) assert.ok([...LABS, ...ASSESSMENTS].some(x => x.component === c.id), c.id + ' has work');
  assert.ok(LABS.length >= 15, 'at least 15 labs');
});

test('row counts match the specification', async () => {
  for (const [t, n] of Object.entries({sales: 5000, products: 250, customers: 600, branches: 5, returns: 150, calendar: 731})) assert.equal(await one(`SELECT count(*)::int FROM ${t}`), n, t);
  assert.deepEqual(facts.rows, {sales: 5000, products: 250, customers: 600, branches: 5, returns: 150, calendar: 731});
  assert.equal(await one("SELECT min(order_date)::text FROM sales") >= '2024-01-01', true); assert.equal(await one("SELECT max(order_date)::text FROM sales") <= '2025-12-31', true);
});

test('the facts agree with SQL computed independently from the database', async () => {
  const near = (a, b, m) => assert.ok(Math.abs(Number(a) - Number(b)) < 0.005, `${m}: ${a} vs ${b}`);
  near(await one(`SELECT sum(${AMOUNT}) FROM sales`), facts.all.sales, 'total sales');
  near(await one(`SELECT sum(s.quantity * p.unit_cost) FROM sales s JOIN products p USING (product_id)`), facts.all.cost, 'total cost');
  assert.equal(await one('SELECT count(DISTINCT order_id)::int FROM sales'), facts.all.orders);
  assert.equal(await one('SELECT count(DISTINCT customer_id)::int FROM sales'), facts.all.customers);
  assert.equal(await one('SELECT sum(quantity)::int FROM sales'), facts.all.units);
  near(await one(`SELECT sum(${AMOUNT}) FROM sales WHERE order_date >= '2025-01-01'`), facts.y2025.sales, '2025 sales');
  near(await one(`SELECT sum(${AMOUNT}) FROM sales WHERE order_date < '2025-01-01'`), facts.y2024.sales, '2024 sales');
  near(await one(`SELECT 100.0 * (SELECT sum(${AMOUNT}) FROM sales WHERE order_date >= '2025-01-01') / (SELECT sum(${AMOUNT}) FROM sales WHERE order_date < '2025-01-01') - 100`), facts.yoy_sales_pct, 'YoY %');
  for (const b of ['Chennai', 'Coimbatore', 'Madurai', 'Tiruchirappalli', 'Salem']) near(await one(`SELECT sum(${S_AMOUNT}) FROM sales s JOIN branches b USING (branch_id) WHERE b.branch_name='${b}'`), facts.branch[b].sales, b);
  for (const c of Object.keys(facts.category)) near(await one(`SELECT sum(${S_AMOUNT}) FROM sales s JOIN products p USING (product_id) WHERE p.category='${c.replace(/'/g, "''")}'`), facts.category[c].sales, c);
  near(await one(`SELECT sum(${AMOUNT}) FROM sales WHERE to_char(order_date,'YYYY-MM')='2025-11'`), facts.month['2025-11'].sales, 'November 2025');
  near(await one(`SELECT sum(${AMOUNT}) FROM sales WHERE order_date BETWEEN '2025-01-01' AND '2025-11-30'`), facts.ytd_2025_nov, 'YTD to 30 Nov 2025');
  near(await one(`SELECT sum(${AMOUNT}) FROM sales WHERE order_date BETWEEN '2025-10-01' AND '2025-12-31'`), facts.rolling3_dec_2025, 'rolling 3 months');
  near(await one('SELECT sum(refund_amount) FROM returns'), facts.returns.refunds, 'refunds');
  assert.equal(await one('SELECT count(*)::int FROM customers c WHERE NOT EXISTS (SELECT 1 FROM sales s WHERE s.customer_id=c.customer_id)'), facts.customers_never_bought);
});

test('integrity: keys, ranges and relationships hold', async () => {
  assert.equal(await one('SELECT count(*)::int FROM returns r JOIN sales s USING (sale_id)'), 150, 'every return refers to a sale');
  assert.equal(await one('SELECT count(DISTINCT sale_id)::int FROM returns'), 150, 'at most one return per sale');
  assert.equal(await one('SELECT count(*)::int FROM returns r JOIN sales s USING (sale_id) WHERE r.quantity_returned > s.quantity OR r.return_date < s.order_date'), 0);
  assert.equal(await one('SELECT count(*)::int FROM sales WHERE discount_pct NOT BETWEEN 0 AND 15'), 0);
  assert.equal(await one('SELECT count(*)::int FROM products WHERE unit_cost >= unit_price'), 0, 'no product sells below cost');
  assert.equal(await one('SELECT count(*)::int FROM (SELECT order_id FROM sales GROUP BY order_id HAVING count(*) > 3) x'), 0);
  assert.equal(await one('SELECT count(*)::int FROM (SELECT order_id FROM sales GROUP BY order_id HAVING count(DISTINCT customer_id) > 1 OR count(DISTINCT order_date) > 1 OR count(DISTINCT branch_id) > 1) x'), 0, 'an order is one customer, one day, one branch');
  assert.ok(facts.all.margin_pct > 15 && facts.all.margin_pct < 35, 'a plausible retail margin');
});

test('the messy sheet contains exactly the problems the facts say it does', () => {
  const lines = readFileSync(`${D}/messy/sales_messy.csv`, 'utf8').trim().split('\n');
  assert.equal(lines.length - 1, facts.messy.rows_after_duplicates_added);
  const rows = lines.slice(1), seen = new Set(); let dupes = 0; for (const r of rows) { if (seen.has(r)) dupes++; seen.add(r); }
  assert.equal(dupes, facts.messy.duplicate_rows);
  assert.equal(rows.filter(r => /,[0-9]+ pcs,/.test(r)).length, facts.messy.qty_as_text_unit);
});

test('the twelve monthly files carry the documented quirks and together equal the 2025 sales', () => {
  let rows = 0;
  for (let m = 1; m <= 12; m++) {
    const t = readFileSync(`${D}/monthly/sales_2025-${String(m).padStart(2, '0')}.csv`, 'utf8'), l = t.trim().split('\n');
    const header = l.findIndex(x => /^sale_id,/i.test(x)); assert.ok(header >= 0);
    if (m === 8) assert.equal(header, 3); else assert.equal(header, 0);
    if (m === 10) assert.match(l[0], /Order_Date/);
    let data = l.slice(header + 1); if (m === 12) { assert.match(l.at(-1), /^Total,/); data = data.slice(0, -1); assert.match(l[0], /remarks/); }
    rows += data.length;
  }
  assert.equal(rows, facts.monthly_clean_rows_2025);
});

test('every dataset pack the course names can be built from existing files', async () => {
  const {PACKS} = await import('../scripts/da/datasets.mjs');
  const present = new Set(readdirSync(`${D}/retail`).map(f => 'retail/' + f).concat(readdirSync(`${D}/messy`).map(f => 'messy/' + f), readdirSync(`${D}/monthly`).map(f => 'monthly/' + f), readdirSync(`${D}/sql`).map(f => 'sql/' + f)));
  for (const p of PACKS.filter(p => !p.from[0].startsWith('..'))) for (const f of p.from) assert.ok(present.has(f), `${p.id}: ${f}`);
});
