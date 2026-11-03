-- Read-only views for the nightly hand-over of fee collections to the separate Company Finance app (scripts/finance-export.mjs).
-- Only these views are readable by the export role; no names, emails, phones or notes are included.
CREATE OR REPLACE VIEW finance_export_courses AS SELECT c.id, c.title, f.amount AS fee FROM courses c LEFT JOIN course_fees f ON f.course_id=c.id;
CREATE OR REPLACE VIEW finance_export_invoices AS SELECT id, course_id, student_id, amount, status, created, voided_at FROM invoices;
CREATE OR REPLACE VIEW finance_export_payments AS SELECT id, invoice_id, kind, amount, method, received_on, receipt_no, created FROM invoice_payments;
DO $$ BEGIN IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='adivas_finance_export') THEN
 GRANT SELECT ON finance_export_courses, finance_export_invoices, finance_export_payments TO adivas_finance_export;
END IF; END $$;
