-- Approximate fees for the 15 programmes the October 2026 fee workbook did not price (the 14 proposed AI programmes and Digital Marketing with AI).
-- Set by the owner's instruction on 2026-10-22 from the existing fee ladder and a competitor check; they can be changed at any time through the fee proposal and approval workflow.
-- Same pattern as migration 003: only where the course exists and has no fee yet, so a fee that has since been approved is never overwritten.
INSERT INTO "course_fees"("course_id","amount","updated_by","updated")
  SELECT v.course_id, v.amount, 'migration-056', (EXTRACT(EPOCH FROM now())*1000)::BIGINT
  FROM (VALUES
  ('ai-for-teachers', 7900),
  ('ai-explorers-kids', 9900),
  ('ai-for-managers', 11900),
  ('ai-for-finance', 10900),
  ('ai-for-sales-marketing', 10900),
  ('ai-for-hr', 10900),
  ('ai-productivity', 9900),
  ('ai-content-design', 10900),
  ('ai-creative-coding-teens', 10900),
  ('ai-workflow-automation', 14900),
  ('ai-business-data-analysis', 15900),
  ('rag-quality-evaluation', 17900),
  ('ai-security-reliability', 17900),
  ('digital-marketing', 18900),
  ('ai-agents-builder', 20900)
  ) AS v(course_id, amount)
  JOIN "courses" c ON c.id = v.course_id
  ON CONFLICT ("course_id") DO NOTHING;
-- A trail in the audit log (one row, whatever the number of fees inserted).
INSERT INTO "audit"("id","actor","role","action","resource","created","detail")
  SELECT gen_random_uuid()::text, 'migration-056', 'system', 'fee-seed', 'approximate-fees-2026-10-22', (EXTRACT(EPOCH FROM now())*1000)::BIGINT,
         '{"note":"Approximate fees for 15 programmes set by the owner on 2026-10-22; changeable through the fee approval workflow"}'::jsonb
  WHERE EXISTS (SELECT 1 FROM "course_fees" WHERE "updated_by" = 'migration-056');
