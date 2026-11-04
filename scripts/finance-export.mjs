// Nightly hand-over of school fee collections to the Company Finance app: reads three read-only views and writes one versioned,
// checksummed JSON file to a private bucket. Finance reads the bucket; neither side holds a login to the other's database.
// Env: PGHOST/PGUSER/PGDATABASE/PGPASSWORD (the read-only export role), SYNC_BUCKET, LEARNER_REF_SALT (secret). Runs as a Cloud Run job.
import pg from 'pg';
import {createHash} from 'node:crypto';

const n = v => (v == null ? null : Number(v));
const sha = s => createHash('sha256').update(s).digest('hex');
/** Pure: shapes the rows into the version-1 export. Learner ids are replaced by a salted hash; amounts stay in rupees. */
export function buildExport({courses, invoices, payments, feeChanges = [], paymentMethods = [], instalmentPlans = [], courseTerms = [], offers = [], instalments = [], concessions = []}, salt, now = Date.now()) {
  if (!salt || salt.length < 16) throw new Error('LEARNER_REF_SALT must be set');
  const out = {
    version: 1, exported_at: now,
    courses: courses.map(c => ({id: c.id, title: c.title, fee: c.fee == null ? null : Number(c.fee)})),
    invoices: invoices.map(i => ({id: i.id, course_id: i.course_id, learner_ref: sha(salt + ':' + i.student_id).slice(0, 24), amount: Number(i.amount), status: i.status, created: Number(i.created), voided_at: i.voided_at == null ? null : Number(i.voided_at), invoice_no: i.invoice_no ?? null, gst_percent: Number(i.gst_percent || 0), base_amount: i.base_amount == null ? null : Number(i.base_amount), gst_amount: Number(i.gst_amount || 0)})),
    payments: payments.map(p => ({id: p.id, invoice_id: p.invoice_id, kind: p.kind, amount: Number(p.amount), method: p.method, received_on: Number(p.received_on), receipt_no: p.receipt_no, created: Number(p.created)})),
    fee_changes: feeChanges.map(f => ({id: f.id, course_id: f.course_id, amount: Number(f.amount), status: f.status, decided_at: f.decided_at == null ? null : Number(f.decided_at), created: Number(f.created)})),
    payment_methods: paymentMethods.map(m => ({id: m.id, label: m.label, status: m.status})),
    instalment_plans: instalmentPlans.map(p => ({id: p.id, title: p.plan_title, course_id: p.course_id ?? null, instalments: Number(p.instalments), charges: n(p.charges_amount), valid_from: n(p.valid_from), valid_to: n(p.valid_to), status: p.status})),
    course_terms: courseTerms.map(t => ({course_id: t.course_id, online: t.online_available ?? null, classroom: t.classroom_available ?? null, exam_fee: n(t.exam_fee), material_fee: n(t.material_fee), project_fee: n(t.project_evaluation_fee), status: t.status})),
    instalments: instalments.map(x => ({id: x.id, invoice_id: x.invoice_id, seq: Number(x.seq), due_on: Number(x.due_on), amount: Number(x.amount)})),
    concessions: concessions.map(c => ({id: c.id, invoice_id: c.invoice_id, kind: c.kind, amount: Number(c.amount), status: c.status, created: Number(c.created)})),
    offers: offers.map(o => ({id: o.id, kind: o.kind, title: o.title, price: n(o.price), discount: n(o.discount_amount), credit_percent: n(o.credit_percent), weeks: n(o.weeks), course_ids: String(o.course_ids || ''), quantity: n(o.quantity), valid_from: n(o.valid_from), valid_to: n(o.valid_to), stackable: !!o.stackable, status: o.status})),
  };
  out.totals = {invoices: out.invoices.length, payments: out.payments.length,
    paid_rupees: out.payments.filter(p => p.kind === 'payment').reduce((a, p) => a + p.amount, 0), refunded_rupees: out.payments.filter(p => p.kind === 'refund').reduce((a, p) => a + p.amount, 0)};
  return out;
}

async function token() {
  const r = await fetch('http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token', {headers: {'Metadata-Flavor': 'Google'}});
  if (!r.ok) throw new Error('Could not get a Google access token'); return (await r.json()).access_token;
}
async function upload(bucket, name, body, type, auth) {
  const r = await fetch(`https://storage.googleapis.com/upload/storage/v1/b/${bucket}/o?uploadType=media&name=${encodeURIComponent(name)}&ifGenerationMatch=0`, {method: 'POST', headers: {Authorization: 'Bearer ' + auth, 'Content-Type': type}, body});
  if (!r.ok) throw new Error('Upload failed: ' + r.status);
}

if (process.argv[1]?.endsWith('finance-export.mjs')) {
  const bucket = process.env.SYNC_BUCKET; if (!bucket) throw new Error('Set SYNC_BUCKET');
  const pool = new pg.Pool({max: 1});
  try {
    const q = async sql => (await pool.query(sql)).rows;
    const file = JSON.stringify(buildExport({courses: await q('SELECT * FROM finance_export_courses'), invoices: await q('SELECT * FROM finance_export_invoices'), payments: await q('SELECT * FROM finance_export_payments'), feeChanges: await q('SELECT * FROM finance_export_fee_changes'), paymentMethods: await q('SELECT * FROM finance_export_payment_methods'), instalmentPlans: await q('SELECT * FROM finance_export_instalment_plans'), courseTerms: await q('SELECT * FROM finance_export_course_terms'), offers: await q('SELECT * FROM finance_export_offers'), instalments: await q('SELECT * FROM finance_export_instalments'), concessions: await q('SELECT * FROM finance_export_concessions')}, process.env.LEARNER_REF_SALT || ''));
    const now = new Date(), day = now.toISOString().slice(0, 10), name = `school-collections/${day}/run-${now.getTime()}.json`, auth = await token();
    await upload(bucket, name, file, 'application/json', auth);
    await upload(bucket, name + '.sha256', sha(file) + '  ' + name.split('/').pop() + '\n', 'text/plain', auth);
    console.log('Exported', name);
  } finally { await pool.end(); }
}
