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
test('the fee views expose only structured fields and the export carries them without people or free text', () => {
  const sql = readFileSync('gcp/migrations/078_finance_export_fee_views.sql', 'utf8').replace(/--.*$/gm, '');
  assert.doesNotMatch(sql, /\b(email|phone|note|reference|reason|proposed_by|approved_by|decided_by|instructions|terms|eligibility|schedule)\b/i);
  const out = buildExport({courses: [], invoices: [], payments: [], feeChanges: [{id: 'f', course_id: 'c', amount: '60000', status: 'approved', decided_at: '9', created: '1'}], paymentMethods: [{id: 'm', label: 'UPI', status: 'approved'}],
    instalmentPlans: [{id: 'p', plan_title: '3 months', course_id: null, instalments: 3, charges_amount: null, valid_from: null, valid_to: null, status: 'approved'}], courseTerms: [{course_id: 'c', online_available: true, classroom_available: null, exam_fee: '500', material_fee: null, project_evaluation_fee: null, status: 'approved'}],
    offers: [{id: 'o', kind: 'other', title: 'Early', price: null, discount_amount: '1500', credit_percent: null, weeks: null, course_ids: '', quantity: null, valid_from: null, valid_to: null, stackable: false, status: 'draft'}]}, 'a-long-secret-salt-value', 5);
  assert.equal(out.fee_changes[0].amount, 60000); assert.equal(out.instalment_plans[0].course_id, null); assert.equal(out.course_terms[0].exam_fee, 500); assert.equal(out.offers[0].discount, 1500);
});
test('the instalment and concession export carries amounts and dates only', () => {
  const sql = readFileSync('gcp/migrations/080_finance_export_instalment_views.sql', 'utf8').replace(/--.*$/gm, '');
  assert.doesNotMatch(sql, /\b(reason|requested_by|decided_by|offer_id|email|phone|name)\b/i);
  const out = buildExport({courses: [], invoices: [], payments: [], instalments: [{id: 'x', invoice_id: 'i', seq: '1', due_on: '5', amount: '2500'}], concessions: [{id: 'c', invoice_id: 'i', kind: 'manual', amount: '1000', status: 'applied', created: '9'}]}, 'a-long-secret-salt-value', 5);
  assert.equal(out.instalments[0].amount, 2500); assert.equal(out.concessions[0].status, 'applied');
});
test('the export carries the invoice number and GST split', () => {
  const out = buildExport({courses: [], invoices: [{id: 'i', course_id: 'c', student_id: 's', amount: '11800', status: 'due', created: '1', voided_at: null, invoice_no: 'INV-00001', gst_percent: 18, base_amount: '10000', gst_amount: '1800'}], payments: []}, 'a-long-secret-salt-value', 5);
  assert.deepEqual([out.invoices[0].invoice_no, out.invoices[0].gst_percent, out.invoices[0].base_amount, out.invoices[0].gst_amount], ['INV-00001', 18, 10000, 1800]);
});
