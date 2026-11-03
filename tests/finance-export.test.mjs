import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildExport} from '../scripts/finance-export.mjs';

test('the finance export carries no personal data and matches its own totals', () => {
  const salt = 'a-long-secret-salt-value';
  const out = buildExport({courses: [{id: 'c', title: 'Python', fee: '50000'}], invoices: [{id: 'i', course_id: 'c', student_id: 'stu-1', amount: '50000', status: 'paid', created: '1', voided_at: null}],
    payments: [{id: 'p', invoice_id: 'i', kind: 'payment', amount: '50000', method: 'upi', received_on: '2', receipt_no: 'R1', created: '3'}]}, salt, 5);
  assert.equal(out.totals.paid_rupees, 50000); assert.equal(out.totals.invoices, 1);
  assert.doesNotMatch(JSON.stringify(out), /stu-1/, 'learner ids are hashed');
  assert.match(out.invoices[0].learner_ref, /^[a-f0-9]{24}$/);
  assert.throws(() => buildExport({courses: [], invoices: [], payments: []}, 'short'), /SALT/);
});
test('the export views expose no name, email, phone, reference or note columns', () => {
  const sql = readFileSync('gcp/migrations/077_finance_export_views.sql', 'utf8');
  assert.doesNotMatch(sql.replace(/--.*$/gm, ''), /\b(name|email|phone|note|reference|place)\b/i);
});
