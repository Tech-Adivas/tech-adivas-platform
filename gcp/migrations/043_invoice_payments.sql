-- Invoice payments, part payments and refunds. The ledger is append-only: a mistake is corrected by a refund, never by editing or deleting a row.
-- Invoices keep their status ('due' until fully paid, then 'paid', or 'cancelled' when voided or fully refunded after payment).
CREATE TABLE "invoice_payments" (
	"id" text PRIMARY KEY NOT NULL,
	"invoice_id" text NOT NULL REFERENCES "invoices"("id"),
	"kind" text NOT NULL,
	"amount" BIGINT NOT NULL,
	"method" text NOT NULL,
	"reference" text NOT NULL DEFAULT '',
	"note" text NOT NULL DEFAULT '',
	"received_on" BIGINT NOT NULL,
	"receipt_no" text NOT NULL UNIQUE,
	"recorded_by" text NOT NULL REFERENCES "students"("id"),
	"created" BIGINT NOT NULL,
	CONSTRAINT "invoice_payment_kind_check" CHECK("kind" IN ('payment','refund')),
	CONSTRAINT "invoice_payment_amount_check" CHECK("amount" > 0),
	CONSTRAINT "invoice_payment_method_check" CHECK("method" IN ('cash','upi','card','bank_transfer','cheque','other'))
);
CREATE INDEX "invoice_payment_invoice_index" ON "invoice_payments" ("invoice_id","created");
-- The same bank / UPI reference cannot be entered twice for one invoice and kind (a double click or a second person re-entering it).
CREATE UNIQUE INDEX "invoice_payment_reference_unique" ON "invoice_payments" ("invoice_id","kind","reference") WHERE "reference" <> '';
CREATE INDEX "invoice_payment_received_index" ON "invoice_payments" ("received_on");

CREATE FUNCTION "invoice_payments_refuse_change"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'The payment ledger cannot be changed; record a refund instead.'; END $$;
CREATE TRIGGER "invoice_payments_no_update_delete" BEFORE UPDATE OR DELETE ON "invoice_payments" FOR EACH ROW EXECUTE FUNCTION "invoice_payments_refuse_change"();

ALTER TABLE "invoices" ADD COLUMN "void_reason" text;
ALTER TABLE "invoices" ADD COLUMN "voided_by" text REFERENCES "students"("id");
ALTER TABLE "invoices" ADD COLUMN "voided_at" BIGINT;

-- Money received and returned per invoice.
CREATE VIEW "invoice_totals" AS
  SELECT i.id AS invoice_id,
         coalesce(sum(p.amount) FILTER (WHERE p.kind = 'payment'), 0)::bigint AS paid,
         coalesce(sum(p.amount) FILTER (WHERE p.kind = 'refund'), 0)::bigint AS refunded
  FROM "invoices" i LEFT JOIN "invoice_payments" p ON p.invoice_id = i.id GROUP BY i.id;
