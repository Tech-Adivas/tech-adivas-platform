-- Invoice numbers, GST on invoices, and a second approver for refunds above ₹5,000. Additive only. Amounts are whole rupees.

CREATE SEQUENCE IF NOT EXISTS "invoice_number_seq" START 1;
ALTER TABLE "invoices" ADD COLUMN IF NOT EXISTS "invoice_no" text;
ALTER TABLE "invoices" ADD COLUMN IF NOT EXISTS "gst_percent" integer NOT NULL DEFAULT 0;
ALTER TABLE "invoices" ADD COLUMN IF NOT EXISTS "base_amount" BIGINT;
ALTER TABLE "invoices" ADD COLUMN IF NOT EXISTS "gst_amount" BIGINT NOT NULL DEFAULT 0;
ALTER TABLE "invoices" ADD COLUMN IF NOT EXISTS "tax_mode" text NOT NULL DEFAULT 'none';
ALTER TABLE "invoices" DROP CONSTRAINT IF EXISTS "invoice_tax_check";
ALTER TABLE "invoices" ADD CONSTRAINT "invoice_tax_check" CHECK("gst_percent" BETWEEN 0 AND 28 AND "tax_mode" IN ('none','inclusive','exclusive') AND "gst_amount" >= 0);
-- Invoices raised before GST was charged carry no tax: the whole amount is the taxable value.
UPDATE "invoices" SET "base_amount" = "amount" WHERE "base_amount" IS NULL;
-- Existing invoices are numbered in the order they were raised; new ones take the next number.
WITH n AS (SELECT "id", row_number() OVER (ORDER BY "created", "id") AS rn FROM "invoices" WHERE "invoice_no" IS NULL)
	UPDATE "invoices" i SET "invoice_no" = 'INV-' || lpad(n.rn::text, 5, '0') FROM n WHERE n."id" = i."id";
SELECT setval('invoice_number_seq', (SELECT count(*) FROM "invoices") + 1, false);
ALTER TABLE "invoices" ALTER COLUMN "invoice_no" SET DEFAULT ('INV-' || lpad(nextval('invoice_number_seq')::text, 5, '0'));
ALTER TABLE "invoices" ALTER COLUMN "invoice_no" SET NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS "invoice_no_unique" ON "invoices" ("invoice_no");

-- Refunds above ₹5,000 wait here until a different approver decides; smaller refunds are posted straight away.
CREATE TABLE IF NOT EXISTS "invoice_refund_requests" (
	"id" text PRIMARY KEY NOT NULL,
	"invoice_id" text NOT NULL REFERENCES "invoices"("id"),
	"amount" BIGINT NOT NULL,
	"method" text NOT NULL,
	"reference" text NOT NULL DEFAULT '',
	"note" text NOT NULL,
	"received_on" BIGINT NOT NULL,
	"status" text NOT NULL DEFAULT 'pending',
	"requested_by" text NOT NULL REFERENCES "students"("id"),
	"decided_by" text REFERENCES "students"("id"),
	"decided_at" BIGINT,
	"created" BIGINT NOT NULL,
	CONSTRAINT "refund_request_amount_check" CHECK("amount" > 0),
	CONSTRAINT "refund_request_status_check" CHECK("status" IN ('pending','approved','rejected')),
	CONSTRAINT "refund_request_decision_check" CHECK(("status" = 'pending' AND "decided_by" IS NULL) OR ("status" <> 'pending' AND "decided_by" IS NOT NULL AND "decided_at" IS NOT NULL AND "decided_by" <> "requested_by"))
);
CREATE INDEX IF NOT EXISTS "refund_request_invoice_index" ON "invoice_refund_requests" ("invoice_id","created");

-- Same as 079, and the GST split is worked out again from the new total (the stored amount is always the total the learner pays).
CREATE OR REPLACE FUNCTION "invoice_apply_concession"(cid text, who text) RETURNS void LANGUAGE plpgsql AS $$
DECLARE c record; r record; paid_amt bigint; new_amt bigint; rem bigint; cut bigint; x record; new_base bigint;
BEGIN
	SELECT * INTO c FROM "invoice_concessions" WHERE "id" = cid FOR UPDATE;
	IF NOT FOUND THEN RAISE EXCEPTION 'concession_missing'; END IF;
	IF c."status" <> 'pending' THEN RAISE EXCEPTION 'concession_decided'; END IF;
	SELECT * INTO r FROM "invoices" WHERE "id" = c."invoice_id" FOR UPDATE;
	IF r."status" <> 'due' THEN RAISE EXCEPTION 'invoice_not_open'; END IF;
	SELECT "paid" INTO paid_amt FROM "invoice_totals" WHERE "invoice_id" = r."id";
	new_amt := r."amount" - c."amount";
	IF new_amt < 1 OR new_amt < paid_amt THEN RAISE EXCEPTION 'concession_too_large'; END IF;
	rem := c."amount";
	FOR x IN SELECT "id", "amount" FROM "invoice_instalments" WHERE "invoice_id" = r."id" ORDER BY "seq" DESC LOOP
		EXIT WHEN rem <= 0;
		cut := LEAST(rem, x."amount");
		IF cut = x."amount" THEN DELETE FROM "invoice_instalments" WHERE "id" = x."id"; ELSE UPDATE "invoice_instalments" SET "amount" = "amount" - cut WHERE "id" = x."id"; END IF;
		rem := rem - cut;
	END LOOP;
	new_base := CASE WHEN r."gst_percent" > 0 THEN round(new_amt * 100.0 / (100 + r."gst_percent")) ELSE new_amt END;
	UPDATE "invoices" SET "amount" = new_amt, "base_amount" = new_base, "gst_amount" = new_amt - new_base, "status" = CASE WHEN new_amt <= paid_amt THEN 'paid' ELSE "status" END WHERE "id" = r."id";
	UPDATE "invoice_concessions" SET "status" = 'applied', "decided_by" = who, "decided_at" = (extract(epoch from now()) * 1000)::bigint WHERE "id" = cid;
END $$;

-- Finance export: the invoice number and the GST split ride along (appended columns only).
CREATE OR REPLACE VIEW finance_export_invoices AS SELECT id, course_id, student_id, amount, status, created, voided_at, invoice_no, gst_percent, base_amount, gst_amount FROM invoices;
