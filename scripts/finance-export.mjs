// Nightly hand-over of school fee collections to the Company Finance app: reads three read-only views and writes one versioned,
// checksummed JSON file to a private bucket. Finance reads the bucket; neither side holds a login to the other's database.
// Env: PGHOST/PGUSER/PGDATABASE/PGPASSWORD (the read-only export role), SYNC_BUCKET, LEARNER_REF_SALT (secret). Runs as a Cloud Run job.
import pg from 'pg';
import {createHash} from 'node:crypto';

const sha = s => createHash('sha256').update(s).digest('hex');
/** Pure: shapes the rows into the version-1 export. Learner ids are replaced by a salted hash; amounts stay in rupees. */
export function buildExport({courses, invoices, payments}, salt, now = Date.now()) {
  if (!salt || salt.length < 16) throw new Error('LEARNER_REF_SALT must be set');
  const out = {
    version: 1, exported_at: now,
    courses: courses.map(c => ({id: c.id, title: c.title, fee: c.fee == null ? null : Number(c.fee)})),
    invoices: invoices.map(i => ({id: i.id, course_id: i.course_id, learner_ref: sha(salt + ':' + i.student_id).slice(0, 24), amount: Number(i.amount), status: i.status, created: Number(i.created), voided_at: i.voided_at == null ? null : Number(i.voided_at)})),
    payments: payments.map(p => ({id: p.id, invoice_id: p.invoice_id, kind: p.kind, amount: Number(p.amount), method: p.method, received_on: Number(p.received_on), receipt_no: p.receipt_no, created: Number(p.created)})),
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
    const file = JSON.stringify(buildExport({courses: await q('SELECT * FROM finance_export_courses'), invoices: await q('SELECT * FROM finance_export_invoices'), payments: await q('SELECT * FROM finance_export_payments')}, process.env.LEARNER_REF_SALT || ''));
    const now = new Date(), day = now.toISOString().slice(0, 10), name = `school-collections/${day}/run-${now.getTime()}.json`, auth = await token();
    await upload(bucket, name, file, 'application/json', auth);
    await upload(bucket, name + '.sha256', sha(file) + '  ' + name.split('/').pop() + '\n', 'text/plain', auth);
    console.log('Exported', name);
  } finally { await pool.end(); }
}
