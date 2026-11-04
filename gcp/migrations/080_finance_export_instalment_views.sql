-- Instalment schedule and concessions for the Company Finance hand-over. Amounts only: no reasons, no names, nobody who asked or approved.
CREATE OR REPLACE VIEW finance_export_instalments AS SELECT id, invoice_id, seq, due_on, amount FROM invoice_instalments;
CREATE OR REPLACE VIEW finance_export_concessions AS SELECT id, invoice_id, kind, amount, status, created FROM invoice_concessions;
DO $$ BEGIN IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='adivas_finance_export') THEN
 GRANT SELECT ON finance_export_instalments, finance_export_concessions TO adivas_finance_export;
END IF; END $$;
