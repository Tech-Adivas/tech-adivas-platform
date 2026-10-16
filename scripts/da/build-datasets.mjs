// Builds the SYNTHETIC datasets for Data Analytics & Power BI (ADV-DA-201), deterministically (seeded), and computes every number the course quotes.
//   node scripts/da/build-datasets.mjs        writes content/datasets/data-analytics-power-bi/** and facts.json
// Nothing here is real: "Tamarind Lane Retail" is a fictional company, customers are invented names, no contact details are generated.
// Money is held in integer paise while computing so totals are exact; the CSVs carry rupee prices and integer discount percentages.
import {mkdirSync, writeFileSync, rmSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {join} from 'node:path';

const OUT = 'content/datasets/data-analytics-power-bi';
rmSync(OUT, {recursive: true, force: true});
for (const d of ['retail', 'messy', 'monthly', 'sql']) mkdirSync(join(OUT, d), {recursive: true});

// ---- seeded random (mulberry32) -------------------------------------------------------------------------------------------------------
let seed = 20260101;
const rnd = () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const pick = a => a[Math.floor(rnd() * a.length)];
const int = (lo, hi) => lo + Math.floor(rnd() * (hi - lo + 1));
const weighted = (items, w) => { let r = rnd() * w.reduce((a, b) => a + b, 0); for (let i = 0; i < items.length; i++) { r -= w[i]; if (r < 0) return items[i]; } return items[items.length - 1]; };
const pad = (n, w) => String(n).padStart(w, '0');
const csv = (head, rows) => [head.join(','), ...rows.map(r => r.map(v => { const s = String(v ?? ''); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(','))].join('\n') + '\n';
const iso = d => d.toISOString().slice(0, 10);

// ---- branches ---------------------------------------------------------------------------------------------------------------------------
const branches = [
  ['B01', 'Chennai', 'Chennai', 'North', '2019-06-01', 0.30], ['B02', 'Coimbatore', 'Coimbatore', 'West', '2020-02-15', 0.24],
  ['B03', 'Madurai', 'Madurai', 'South', '2018-11-10', 0.20], ['B04', 'Tiruchirappalli', 'Tiruchirappalli', 'Central', '2021-01-20', 0.14],
  ['B05', 'Salem', 'Salem', 'West', '2022-08-05', 0.12],
].map(([id, name, city, region, opened, w]) => ({id, name, city, region, opened, w}));

// ---- products (250) ---------------------------------------------------------------------------------------------------------------------
const CATS = {
  Grocery: {w: 0.34, items: ['Basmati Rice', 'Idli Rice', 'Toor Dal', 'Moong Dal', 'Sunflower Oil', 'Groundnut Oil', 'Tea Powder', 'Filter Coffee', 'Sugar', 'Iodised Salt', 'Turmeric Powder', 'Chilli Powder', 'Wheat Atta', 'Ghee', 'Rava', 'Poha'], sizes: ['500 g', '1 kg', '5 kg'], price: [38, 780], cost: [0.74, 0.86]},
  'Home & Kitchen': {w: 0.18, items: ['Pressure Cooker', 'Non-stick Tawa', 'Steel Water Bottle', 'Dinner Set', 'Storage Container Set', 'Mixer Grinder Jar', 'Kadai', 'Idli Cooker', 'Lunch Box', 'Cleaning Mop'], sizes: ['Small', 'Medium', 'Large'], price: [149, 2899], cost: [0.62, 0.78]},
  Electronics: {w: 0.14, items: ['LED Bulb Pack', 'Extension Board', 'Wireless Mouse', 'Bluetooth Speaker', 'Power Bank', 'USB Cable', 'Table Fan', 'Induction Cooktop', 'Headphones', 'Smart Plug'], sizes: ['Basic', 'Plus', 'Pro'], price: [199, 6499], cost: [0.80, 0.90]},
  Apparel: {w: 0.14, items: ['Cotton Shirt', 'Kids T-shirt', 'Cotton Saree', 'Handloom Dhoti', 'Track Pants', 'Formal Trousers', 'School Uniform Shirt', 'Salwar Set', 'Bed Sheet', 'Towel Set'], sizes: ['S', 'M', 'L'], price: [149, 2499], cost: [0.55, 0.72]},
  Stationery: {w: 0.10, items: ['Notebook Pack', 'Gel Pen Box', 'Geometry Box', 'Art Colour Set', 'School Bag', 'File Folder', 'Sticky Notes', 'Whiteboard Markers', 'Scientific Calculator', 'Drawing Book'], sizes: ['Standard', 'Value', 'Premium'], price: [29, 1299], cost: [0.60, 0.75]},
  'Personal Care': {w: 0.10, items: ['Herbal Shampoo', 'Bath Soap Pack', 'Toothpaste', 'Coconut Hair Oil', 'Face Wash', 'Body Lotion', 'Sunscreen', 'Hand Wash', 'Talcum Powder', 'Shaving Kit'], sizes: ['Small', 'Regular', 'Family'], price: [35, 699], cost: [0.58, 0.72]},
};
const products = [], seen = new Set(); let pid = 1;
const catNames = Object.keys(CATS), perCat = {Grocery: 56, 'Home & Kitchen': 40, Electronics: 38, Apparel: 42, Stationery: 38, 'Personal Care': 36};
for (const cat of catNames) {
  const c = CATS[cat]; let made = 0, guard = 0;
  while (made < perCat[cat] && guard++ < 5000) {
    const item = pick(c.items), size = pick(c.sizes), tier = pick(['TL Value', 'TL Select', 'TL Premium']), name = `${tier} ${item} ${size}`;
    if (seen.has(name)) continue; seen.add(name);
    const base = c.price[0] + (c.price[1] - c.price[0]) * Math.pow(rnd(), 2.2), mult = {'TL Value': 0.85, 'TL Select': 1, 'TL Premium': 1.3}[tier];
    const price = Math.max(c.price[0], Math.round(base * mult / 5) * 5 - 1), cost = Math.round(price * (c.cost[0] + (c.cost[1] - c.cost[0]) * rnd()));
    products.push({id: 'P' + pad(pid++, 3), name, category: cat, sub: item, brand: tier, price, cost}); made++;
  }
}
if (products.length !== 250) throw new Error('expected 250 products, got ' + products.length);

// ---- customers (600) --------------------------------------------------------------------------------------------------------------------
const FIRST = ['Arun', 'Bharathi', 'Chitra', 'Deepak', 'Divya', 'Elango', 'Farhana', 'Ganesh', 'Hema', 'Ilango', 'Janani', 'Karthik', 'Kavitha', 'Lakshmi', 'Manoj', 'Meena', 'Nandini', 'Naveen', 'Oviya', 'Prakash', 'Priya', 'Qadir', 'Ramesh', 'Revathi', 'Saravanan', 'Selvi', 'Tamilselvan', 'Uma', 'Vignesh', 'Yamuna', 'Anbu', 'Bala', 'Chandru', 'Dhanalakshmi', 'Esakki', 'Gowri', 'Harish', 'Indira', 'Jayakumar', 'Kala', 'Murugan', 'Nithya', 'Pandian', 'Rajeswari', 'Senthil', 'Thenmozhi', 'Vasanth', 'Vimala', 'Yogesh', 'Zainab'];
const LAST = ['Kumar', 'Raj', 'Nathan', 'Pillai', 'Devi', 'Sundaram', 'Krishnan', 'Iyer', 'Rao', 'Subramanian', 'Murthy', 'Mohan', 'Chandran', 'Natarajan', 'Balaji', 'Rajan', 'Arumugam', 'Palani', 'Velu', 'Ravi', 'Selvam', 'Ashok', 'Mani', 'Anand', 'Ganapathy', 'Shanmugam', 'Thangavel', 'Rathinam', 'Kannan', 'Sekar'];
const SEG = ['Retail', 'Retail', 'Retail', 'Retail', 'Wholesale', 'Corporate'];
const customers = [], cseen = new Set();
while (customers.length < 600) {
  const n = `${pick(FIRST)} ${pick(LAST)}`; if (cseen.has(n)) continue; cseen.add(n);
  const home = weighted(branches, branches.map(b => b.w)), id = 'C' + pad(customers.length + 1, 4);
  customers.push({id, name: n, city: home.city, segment: pick(SEG), joined: iso(new Date(Date.UTC(2018, 0, 1) + int(0, 2400) * 86400000)), home: home.id});
}

// ---- sales (5,000 lines) over 2024-01-01..2025-12-31 -----------------------------------------------------------------------------------
const START = Date.UTC(2024, 0, 1), DAYS = 731;       // 2024 is a leap year
const season = (d) => { const m = d.getUTCMonth(); return [0.95, 0.85, 0.9, 1.0, 0.9, 0.85, 0.9, 0.95, 1.0, 1.35, 1.45, 1.2][m] * (d.getUTCDay() === 0 || d.getUTCDay() === 6 ? 1.25 : 1); };
const dayW = Array.from({length: DAYS}, (_, i) => { const d = new Date(START + i * 86400000); return season(d) * (i >= 366 ? 1.12 : 1); });   // 2025 grows about 12 %
const dayCum = []; dayW.reduce((a, w, i) => (dayCum[i] = a + w), 0);
const drawDay = () => { const r = rnd() * dayCum[DAYS - 1]; let lo = 0, hi = DAYS - 1; while (lo < hi) { const mid = (lo + hi) >> 1; dayCum[mid] > r ? hi = mid : lo = mid + 1; } return lo; };
const catW = Object.fromEntries(catNames.map(c => [c, CATS[c].w])), byCat = Object.fromEntries(catNames.map(c => [c, products.filter(p => p.category === c)]));
const pay = ['UPI', 'UPI', 'UPI', 'Card', 'Card', 'Cash', 'Cash', 'Credit'];
const byHome = Object.fromEntries(branches.map(b => [b.id, customers.filter(c => c.home === b.id)]));
const sales = []; let oid = 1;
while (sales.length < 5000) {
  const day = drawDay(), date = iso(new Date(START + day * 86400000)), b = weighted(branches, branches.map(x => x.w)), orderId = 'O' + pad(oid++, 5);
  const c = rnd() < 0.82 ? pick(byHome[b.id]) : pick(customers), lines = weighted([1, 2, 3], [0.5, 0.33, 0.17]), used = new Set();
  const festive = [9, 10, 0].includes(new Date(START + day * 86400000).getUTCMonth());
  for (let k = 0; k < lines && sales.length < 5000; k++) {
    const cat = weighted(catNames, catNames.map(n => catW[n])), p = pick(byCat[cat]); if (used.has(p.id)) continue; used.add(p.id);
    const qty = cat === 'Grocery' ? int(1, 6) : cat === 'Electronics' ? int(1, 2) : int(1, 4);
    const discPool = festive ? [0, 5, 10, 10, 15, 15] : cat === 'Electronics' && b.id === 'B05' ? [5, 10, 15, 15] : [0, 0, 0, 5, 5, 10];
    sales.push({id: 'S' + pad(sales.length + 1, 6), order: orderId, date, branch: b.id, customer: c.id, product: p.id, qty, price: day >= 366 && cat !== 'Grocery' ? Math.round(p.price * 1.03) : p.price, disc: pick(discPool), pay: pick(pay)});
  }
}
sales.sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
sales.forEach((s, i) => { s.id = 'S' + pad(i + 1, 6); });
const prod = Object.fromEntries(products.map(p => [p.id, p])), br = Object.fromEntries(branches.map(b => [b.id, b])), cust = Object.fromEntries(customers.map(c => [c.id, c]));
const paise = s => s.qty * s.price * (100 - s.disc);          // line amount in paise
const costPaise = s => s.qty * prod[s.product].cost * 100;

// ---- returns (150) ----------------------------------------------------------------------------------------------------------------------
const REASONS = ['Damaged on delivery', 'Wrong item', 'Size or fit', 'Quality not as expected', 'Changed mind', 'Defective'];
const eligible = sales.filter(s => s.date <= '2025-12-01');
const returnsPick = new Set(); const rw = eligible.map(s => ['Electronics', 'Apparel'].includes(prod[s.product].category) ? 3 : 1);
while (returnsPick.size < 150) returnsPick.add(weighted(eligible, rw));
const returns = [...returnsPick].sort((a, b) => a.id.localeCompare(b.id)).map((s, i) => {
  const rq = int(1, s.qty), after = new Date(Date.parse(s.date) + int(3, 30) * 86400000), amt = Math.round(rq * s.price * (100 - s.disc) / 100);
  return {id: 'R' + pad(i + 1, 4), sale: s.id, date: iso(after), qty: rq, reason: pick(REASONS), refund: amt};
});

// ---- calendar ---------------------------------------------------------------------------------------------------------------------------
const MN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], DN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const isoWeek = d => { const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())); t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7)); return Math.ceil(((t - Date.UTC(t.getUTCFullYear(), 0, 1)) / 86400000 + 1) / 7); };
const calendar = Array.from({length: DAYS}, (_, i) => {
  const d = new Date(START + i * 86400000), y = d.getUTCFullYear(), m = d.getUTCMonth(), fy = m >= 3 ? y : y - 1;
  return [iso(d), y, Math.floor(m / 3) + 1, m + 1, MN[m], MN[m].slice(0, 3), `${y}-${pad(m + 1, 2)}`, isoWeek(d), d.getUTCDay() === 0 ? 7 : d.getUTCDay(), DN[d.getUTCDay()], d.getUTCDay() === 0 || d.getUTCDay() === 6 ? 'Yes' : 'No', `FY${fy}-${String(fy + 1).slice(2)}`];
});

// ---- write the retail CSVs ---------------------------------------------------------------------------------------------------------------
const R = join(OUT, 'retail');
writeFileSync(join(R, 'branches.csv'), csv(['branch_id', 'branch_name', 'city', 'region', 'opened_on'], branches.map(b => [b.id, b.name, b.city, b.region, b.opened])));
writeFileSync(join(R, 'products.csv'), csv(['product_id', 'product_name', 'category', 'subcategory', 'brand', 'unit_price', 'unit_cost'], products.map(p => [p.id, p.name, p.category, p.sub, p.brand, p.price, p.cost])));
writeFileSync(join(R, 'customers.csv'), csv(['customer_id', 'customer_name', 'city', 'segment', 'joined_on'], customers.map(c => [c.id, c.name, c.city, c.segment, c.joined])));
const salesRows = sales.map(s => [s.id, s.order, s.date, s.branch, s.customer, s.product, s.qty, s.price, s.disc, s.pay]);
const SALES_HEAD = ['sale_id', 'order_id', 'order_date', 'branch_id', 'customer_id', 'product_id', 'quantity', 'unit_price', 'discount_pct', 'payment_method'];
writeFileSync(join(R, 'sales.csv'), csv(SALES_HEAD, salesRows));
writeFileSync(join(R, 'returns.csv'), csv(['return_id', 'sale_id', 'return_date', 'quantity_returned', 'reason', 'refund_amount'], returns.map(r => [r.id, r.sale, r.date, r.qty, r.reason, r.refund])));
writeFileSync(join(R, 'calendar.csv'), csv(['date', 'year', 'quarter', 'month_number', 'month_name', 'month_short', 'year_month', 'iso_week', 'day_of_week', 'day_name', 'is_weekend', 'financial_year'], calendar));

// ---- SQL scripts ------------------------------------------------------------------------------------------------------------------------
const SCHEMA = `-- Tamarind Lane Retail (fictional) - retail database for the ADIVAS Data Analytics & Power BI course.
-- PostgreSQL. Run this file first, then load the CSV files with load_psql.sql, or run retail_inserts.sql instead.
DROP TABLE IF EXISTS returns, sales, calendar, customers, products, branches CASCADE;
CREATE TABLE branches  (branch_id text PRIMARY KEY, branch_name text NOT NULL, city text NOT NULL, region text NOT NULL, opened_on date NOT NULL);
CREATE TABLE products  (product_id text PRIMARY KEY, product_name text NOT NULL UNIQUE, category text NOT NULL, subcategory text NOT NULL, brand text NOT NULL, unit_price integer NOT NULL CHECK (unit_price > 0), unit_cost integer NOT NULL CHECK (unit_cost > 0));
CREATE TABLE customers (customer_id text PRIMARY KEY, customer_name text NOT NULL, city text NOT NULL, segment text NOT NULL, joined_on date NOT NULL);
CREATE TABLE calendar  (date date PRIMARY KEY, year integer NOT NULL, quarter integer NOT NULL, month_number integer NOT NULL, month_name text NOT NULL, month_short text NOT NULL, year_month text NOT NULL, iso_week integer NOT NULL, day_of_week integer NOT NULL, day_name text NOT NULL, is_weekend text NOT NULL, financial_year text NOT NULL);
CREATE TABLE sales     (sale_id text PRIMARY KEY, order_id text NOT NULL, order_date date NOT NULL REFERENCES calendar(date), branch_id text NOT NULL REFERENCES branches, customer_id text NOT NULL REFERENCES customers, product_id text NOT NULL REFERENCES products, quantity integer NOT NULL CHECK (quantity > 0), unit_price integer NOT NULL CHECK (unit_price > 0), discount_pct integer NOT NULL CHECK (discount_pct BETWEEN 0 AND 100), payment_method text NOT NULL);
CREATE TABLE returns   (return_id text PRIMARY KEY, sale_id text NOT NULL REFERENCES sales, return_date date NOT NULL, quantity_returned integer NOT NULL CHECK (quantity_returned > 0), reason text NOT NULL, refund_amount numeric(12,2) NOT NULL CHECK (refund_amount >= 0));
CREATE INDEX sales_date_idx ON sales (order_date); CREATE INDEX sales_branch_idx ON sales (branch_id); CREATE INDEX sales_product_idx ON sales (product_id); CREATE INDEX sales_customer_idx ON sales (customer_id);
`;
const LOAD = `-- Run from psql in the folder that holds the CSV files, after schema.sql:   psql -d retail -f load_psql.sql
\\copy branches  FROM 'branches.csv'  WITH (FORMAT csv, HEADER true)
\\copy products  FROM 'products.csv'  WITH (FORMAT csv, HEADER true)
\\copy customers FROM 'customers.csv' WITH (FORMAT csv, HEADER true)
\\copy calendar  FROM 'calendar.csv'  WITH (FORMAT csv, HEADER true)
\\copy sales     FROM 'sales.csv'     WITH (FORMAT csv, HEADER true)
\\copy returns   FROM 'returns.csv'   WITH (FORMAT csv, HEADER true)
SELECT 'sales' AS table_name, count(*) FROM sales UNION ALL SELECT 'products', count(*) FROM products UNION ALL SELECT 'customers', count(*) FROM customers UNION ALL SELECT 'branches', count(*) FROM branches UNION ALL SELECT 'returns', count(*) FROM returns UNION ALL SELECT 'calendar', count(*) FROM calendar;
`;
const q = v => typeof v === 'number' ? String(v) : "'" + String(v).replace(/'/g, "''") + "'";
const ins = (t, cols, rows) => { const out = []; for (let i = 0; i < rows.length; i += 250) out.push(`INSERT INTO ${t} (${cols.join(', ')}) VALUES\n` + rows.slice(i, i + 250).map(r => '  (' + r.map(q).join(', ') + ')').join(',\n') + ';'); return out.join('\n'); };
const INSERTS = [SCHEMA, ins('branches', ['branch_id', 'branch_name', 'city', 'region', 'opened_on'], branches.map(b => [b.id, b.name, b.city, b.region, b.opened])),
  ins('products', ['product_id', 'product_name', 'category', 'subcategory', 'brand', 'unit_price', 'unit_cost'], products.map(p => [p.id, p.name, p.category, p.sub, p.brand, p.price, p.cost])),
  ins('customers', ['customer_id', 'customer_name', 'city', 'segment', 'joined_on'], customers.map(c => [c.id, c.name, c.city, c.segment, c.joined])),
  ins('calendar', ['date', 'year', 'quarter', 'month_number', 'month_name', 'month_short', 'year_month', 'iso_week', 'day_of_week', 'day_name', 'is_weekend', 'financial_year'], calendar),
  ins('sales', SALES_HEAD, salesRows), ins('returns', ['return_id', 'sale_id', 'return_date', 'quantity_returned', 'reason', 'refund_amount'], returns.map(r => [r.id, r.sale, r.date, r.qty, r.reason, r.refund]))].join('\n');
writeFileSync(join(OUT, 'sql', 'schema.sql'), SCHEMA); writeFileSync(join(OUT, 'sql', 'load_psql.sql'), LOAD); writeFileSync(join(OUT, 'sql', 'retail_inserts.sql'), INSERTS);

// ---- messy sheet (300 rows, 2025) with every injected problem counted ----------------------------------------------------------------------
const base = sales.filter(s => s.date >= '2025-03-01').slice(0, 300).map(s => ({sale: s.id, date: s.date, branch: br[s.branch].name, customer: s.customer, product: prod[s.product].name, category: prod[s.product].category, qty: String(s.qty), price: String(s.price), disc: String(s.disc), pay: s.pay}));
const issues = {rows_before: 300, duplicate_rows: 0, blank_branch: 0, blank_customer: 0, blank_price: 0, branch_spelling: 0, text_dates: 0, qty_as_text_unit: 0, negative_qty: 0, price_as_currency_text: 0, discount_over_100: 0, trailing_spaces_product: 0};
const used = new Set(), at = (n) => { const out = []; while (out.length < n) { const i = int(0, 299); if (!used.has(i)) { used.add(i); out.push(i); } } return out; };
at(11).forEach(i => { base[i].branch = ''; issues.blank_branch++; });
at(9).forEach(i => { base[i].customer = ''; issues.blank_customer++; });
at(8).forEach(i => { base[i].price = ''; issues.blank_price++; });
at(18).forEach(i => { base[i].branch = pick([base[i].branch.toLowerCase(), base[i].branch.toUpperCase(), ' ' + base[i].branch + ' ']); issues.branch_spelling++; });
at(22).forEach(i => { const [y, m, d] = base[i].date.split('-'); base[i].date = pick([`${d}-${m}-${y}`, `${d} ${MN[+m - 1].slice(0, 3)} ${y}`]); issues.text_dates++; });
at(10).forEach(i => { base[i].qty = base[i].qty + ' pcs'; issues.qty_as_text_unit++; });
at(5).forEach(i => { base[i].qty = '-' + base[i].qty; issues.negative_qty++; });
at(6).forEach(i => { base[i].price = '₹' + Number(base[i].price).toLocaleString('en-IN'); issues.price_as_currency_text++; });
at(4).forEach(i => { base[i].disc = pick(['150', '120', '200', '999']); issues.discount_over_100++; });
at(20).forEach(i => { base[i].product = base[i].product + '  '; issues.trailing_spaces_product++; });
const dupIdx = at(14).slice(); const dupes = dupIdx.map(i => ({...base[i]}));
const messy = base.slice(); dupes.forEach((d, k) => messy.splice(30 + k * 19, 0, d)); issues.duplicate_rows = dupes.length; issues.rows_after_duplicates_added = messy.length;
const MHEAD = ['Sale ID', 'Order Date', 'Branch', 'Customer ID', 'Product', 'Category', 'Qty', 'Unit Price', 'Discount %', 'Payment Method'];
const messyRows = messy.map(m => [m.sale, m.date, m.branch, m.customer, m.product, m.category, m.qty, m.price, m.disc, m.pay]);
writeFileSync(join(OUT, 'messy', 'sales_messy.csv'), csv(MHEAD, messyRows));
writeFileSync(join(OUT, 'messy', '_messy.json'), JSON.stringify({head: MHEAD, rows: messyRows}));

// ---- twelve monthly files for 2025 with realistic export quirks --------------------------------------------------------------------------
const quirks = {};
for (let m = 1; m <= 12; m++) {
  const ym = `2025-${pad(m, 2)}`, rows = salesRows.filter(r => r[2].startsWith(ym));
  let text;
  if (m === 8) { text = 'Tamarind Lane Retail - monthly sales export\nPeriod: August 2025\n\n' + csv(SALES_HEAD, rows); quirks[ym] = 'three title lines above the header row'; }
  else if (m === 10) { text = csv(SALES_HEAD.map(h => h === 'order_date' ? 'Order_Date' : h), rows); quirks[ym] = 'the order_date header is spelled Order_Date'; }
  else if (m === 12) { text = csv([...SALES_HEAD, 'remarks'], rows.map((r, i) => [...r, i === 0 ? 'festival week' : ''])) + `Total,,,,,,${rows.reduce((a, r) => a + r[6], 0)},,,\n`; quirks[ym] = 'an extra remarks column and a Total row at the bottom'; }
  else text = csv(SALES_HEAD, rows);
  writeFileSync(join(OUT, 'monthly', `sales_${ym}.csv`), text);
}

// ---- facts -------------------------------------------------------------------------------------------------------------------------------
const sum = (a, f) => a.reduce((x, y) => x + f(y), 0), rup = p => Math.round(p) / 100;
const agg = list => { const s = sum(list, paise), c = sum(list, costPaise); return {sales: rup(s), cost: rup(c), profit: rup(s - c), margin_pct: Math.round((s - c) / s * 10000) / 100, orders: new Set(list.map(x => x.order)).size, lines: list.length, units: sum(list, x => x.qty), customers: new Set(list.map(x => x.customer)).size, aov: Math.round(s / new Set(list.map(x => x.order)).size) / 100}; };
const facts = {company: 'Tamarind Lane Retail (fictional)', currency: 'INR', rows: {sales: sales.length, products: products.length, customers: customers.length, branches: branches.length, returns: returns.length, calendar: calendar.length}, all: agg(sales)};
for (const y of [2024, 2025]) facts['y' + y] = agg(sales.filter(s => s.date.startsWith(String(y))));
facts.yoy_sales_pct = Math.round((facts.y2025.sales - facts.y2024.sales) / facts.y2024.sales * 10000) / 100;
facts.branch = {}; facts.branch2025 = {}; for (const b of branches) { facts.branch[b.name] = agg(sales.filter(s => s.branch === b.id)); facts.branch2025[b.name] = agg(sales.filter(s => s.branch === b.id && s.date.startsWith('2025'))); }
facts.category = {}; facts.category2025 = {}; for (const c of catNames) { facts.category[c] = agg(sales.filter(s => prod[s.product].category === c)); facts.category2025[c] = agg(sales.filter(s => prod[s.product].category === c && s.date.startsWith('2025'))); }
facts.month = {}; for (const y of [2024, 2025]) for (let m = 1; m <= 12; m++) { const ym = `${y}-${pad(m, 2)}`; facts.month[ym] = agg(sales.filter(s => s.date.startsWith(ym))); }
const top = {}; for (const s of sales) top[s.product] = (top[s.product] || 0) + paise(s);
facts.top_products = Object.entries(top).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 5).map(([id, p]) => ({id, name: prod[id].name, category: prod[id].category, sales: rup(p)}));
const refunds = sum(returns, r => r.refund); facts.returns = {count: returns.length, refunds: refunds, net_sales: Math.round((sum(sales, paise) / 100 - refunds) * 100) / 100, electronics_apparel_share_pct: Math.round(returns.filter(r => ['Electronics', 'Apparel'].includes(prod[sales.find(s => s.id === r.sale).product].category)).length / returns.length * 1000) / 10};
const rBr = {}; for (const r of returns) { const s = sales.find(x => x.id === r.sale); rBr[br[s.branch].name] = (rBr[br[s.branch].name] || 0) + 1; } facts.returns.by_branch = rBr;
facts.ytd_2025_nov = Math.round(sum(sales.filter(s => s.date >= '2025-01-01' && s.date <= '2025-11-30'), paise)) / 100;
facts.rolling3_dec_2025 = Math.round(['2025-10', '2025-11', '2025-12'].reduce((a, k) => a + facts.month[k].sales * 100, 0)) / 100;
facts.mom_dec_vs_nov_2025_pct = Math.round((facts.month['2025-12'].sales - facts.month['2025-11'].sales) / facts.month['2025-11'].sales * 10000) / 100;
facts.customers_never_bought = customers.length - facts.all.customers;
facts.messy = issues; facts.monthly_quirks = quirks;
facts.monthly_clean_rows_2025 = salesRows.filter(r => r[2].startsWith('2025')).length;
facts.discount_lines_gt0 = sales.filter(s => s.disc > 0).length;
facts.payment = {}; for (const m of [...new Set(pay)]) facts.payment[m] = sales.filter(s => s.pay === m).length;
writeFileSync(join(OUT, 'facts.json'), JSON.stringify(facts, null, 2) + '\n');

// ---- Excel workbooks (python openpyxl: real numbers, real dates, text where the lab needs text) -------------------------------------------
writeFileSync(join(OUT, '_retail.json'), JSON.stringify({branches: {head: ['branch_id', 'branch_name', 'city', 'region', 'opened_on'], rows: branches.map(b => [b.id, b.name, b.city, b.region, b.opened])},
  products: {head: ['product_id', 'product_name', 'category', 'subcategory', 'brand', 'unit_price', 'unit_cost'], rows: products.map(p => [p.id, p.name, p.category, p.sub, p.brand, p.price, p.cost])},
  customers: {head: ['customer_id', 'customer_name', 'city', 'segment', 'joined_on'], rows: customers.map(c => [c.id, c.name, c.city, c.segment, c.joined])},
  sales: {head: SALES_HEAD, rows: salesRows}, returns: {head: ['return_id', 'sale_id', 'return_date', 'quantity_returned', 'reason', 'refund_amount'], rows: returns.map(r => [r.id, r.sale, r.date, r.qty, r.reason, r.refund])}}));
execFileSync('python3', ['-I', 'scripts/da/make-xlsx.py', OUT], {stdio: 'inherit'});
rmSync(join(OUT, '_retail.json')); rmSync(join(OUT, 'messy', '_messy.json'));
console.log('datasets written to', OUT);
console.log(JSON.stringify({sales: facts.all.sales, y2024: facts.y2024.sales, y2025: facts.y2025.sales, yoy: facts.yoy_sales_pct, orders: facts.all.orders, customers: facts.all.customers, profit: facts.all.profit, margin: facts.all.margin_pct, refunds: facts.returns.refunds}));
