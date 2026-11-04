-- Cheque clearance. A cheque payment is recorded at once but waits here until the bank clears it; a bounced cheque stops counting as money received.
-- The payment ledger itself is never changed: a bounce is a note beside the payment, and the totals leave that payment out.
CREATE TABLE IF NOT EXISTS "payment_clearances" (
	"payment_id" text PRIMARY KEY NOT NULL REFERENCES "invoice_payments"("id"),
	"status" text NOT NULL DEFAULT 'pending',
	"note" text NOT NULL DEFAULT '',
	"decided_by" text REFERENCES "students"("id"),
	"decided_at" BIGINT,
	"created" BIGINT NOT NULL,
	CONSTRAINT "clearance_status_check" CHECK("status" IN ('pending','cleared','bounced')),
	CONSTRAINT "clearance_decision_check" CHECK("status" = 'pending' OR ("decided_by" IS NOT NULL AND "decided_at" IS NOT NULL))
);
CREATE OR REPLACE VIEW "invoice_totals" AS
	SELECT i.id AS invoice_id,
		coalesce(sum(p.amount) FILTER (WHERE p.kind = 'payment' AND c.status IS DISTINCT FROM 'bounced'), 0)::bigint AS paid,
		coalesce(sum(p.amount) FILTER (WHERE p.kind = 'refund'), 0)::bigint AS refunded
	FROM "invoices" i LEFT JOIN "invoice_payments" p ON p.invoice_id = i.id LEFT JOIN "payment_clearances" c ON c.payment_id = p.id GROUP BY i.id;

-- Marks a cheque as cleared or bounced. A bounce reopens a paid invoice for what is now unpaid. Refused if money from that cheque has already been refunded.
CREATE OR REPLACE FUNCTION "payment_clearance_decide"(pid text, verdict text, who text, why text) RETURNS void LANGUAGE plpgsql AS $$
DECLARE c record; p record; inv record; paid_now bigint; refunded_now bigint;
BEGIN
	SELECT * INTO c FROM "payment_clearances" WHERE "payment_id" = pid FOR UPDATE;
	IF NOT FOUND THEN RAISE EXCEPTION 'clearance_missing'; END IF;
	IF c."status" <> 'pending' THEN RAISE EXCEPTION 'clearance_decided'; END IF;
	IF verdict NOT IN ('cleared','bounced') THEN RAISE EXCEPTION 'clearance_verdict'; END IF;
	SELECT * INTO p FROM "invoice_payments" WHERE "id" = pid;
	SELECT * INTO inv FROM "invoices" WHERE "id" = p."invoice_id" FOR UPDATE;
	UPDATE "payment_clearances" SET "status" = verdict, "note" = why, "decided_by" = who, "decided_at" = (extract(epoch from now()) * 1000)::bigint WHERE "payment_id" = pid;
	IF verdict = 'bounced' THEN
		SELECT "paid", "refunded" INTO paid_now, refunded_now FROM "invoice_totals" WHERE "invoice_id" = inv."id";
		IF refunded_now > paid_now THEN RAISE EXCEPTION 'clearance_refunded'; END IF;
		IF inv."status" = 'paid' AND paid_now < inv."amount" THEN UPDATE "invoices" SET "status" = 'due' WHERE "id" = inv."id"; END IF;
	END IF;
END $$;

-- A bounced cheque is not money received, so it is left out of the hand-over to Company Finance (same columns as before).
CREATE OR REPLACE VIEW finance_export_payments AS
	SELECT p.id, p.invoice_id, p.kind, p.amount, p.method, p.received_on, p.receipt_no, p.created
	FROM invoice_payments p LEFT JOIN payment_clearances c ON c.payment_id = p.id WHERE c.status IS DISTINCT FROM 'bounced';
