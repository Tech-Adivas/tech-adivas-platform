-- More read-only views for the Company Finance hand-over (scripts/finance-export.mjs): fee changes, payment methods, instalment plans, course terms and offers.
-- Only structured fields are exposed: no proposer or approver, no reasons, no instructions or terms text, nothing about a person.
CREATE OR REPLACE VIEW finance_export_fee_changes AS SELECT id, course_id, proposed_amount AS amount, status, decided_at, created FROM fee_proposals;
CREATE OR REPLACE VIEW finance_export_payment_methods AS SELECT id, label, status FROM payment_methods;
CREATE OR REPLACE VIEW finance_export_instalment_plans AS SELECT id, name AS plan_title, course_id, instalments, charges_amount, valid_from, valid_to, status FROM instalment_plans;
CREATE OR REPLACE VIEW finance_export_course_terms AS SELECT course_id, online_available, classroom_available, exam_fee, material_fee, project_evaluation_fee, status FROM course_terms;
CREATE OR REPLACE VIEW finance_export_offers AS SELECT id, kind, title, price, discount_amount, credit_percent, weeks, course_ids, quantity, valid_from, valid_to, stackable, status FROM offers;
DO $$ BEGIN IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='adivas_finance_export') THEN
 GRANT SELECT ON finance_export_fee_changes, finance_export_payment_methods, finance_export_instalment_plans, finance_export_course_terms, finance_export_offers TO adivas_finance_export;
END IF; END $$;
