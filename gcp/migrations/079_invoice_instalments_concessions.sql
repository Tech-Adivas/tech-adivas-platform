-- Invoice due dates and instalments, structured instalment plans, and concessions with a second approver above ₹5,000.
-- Additive only. Amounts are whole rupees and dates are milliseconds, like the rest of the schema.
-- The payment ledger stays append-only: what has been paid against each instalment is derived (oldest instalment first) from the ledger, never written.

ALTER TABLE "instalment_plans" ADD COLUMN IF NOT EXISTS "down_payment_percent" integer NOT NULL DEFAULT 0;
ALTER TABLE "instalment_plans" ADD COLUMN IF NOT EXISTS "interval_days" integer NOT NULL DEFAULT 30;
ALTER TABLE "instalment_plans" DROP CONSTRAINT IF EXISTS "instalment_plans_structure_check";
ALTER TABLE "instalment_plans" ADD CONSTRAINT "instalment_plans_structure_check" CHECK("down_payment_percent" BETWEEN 0 AND 90 AND "interval_days" BETWEEN 1 AND 180);

-- The fee the invoice was billed at, and the plan it follows (if any). "amount" stays the amount still payable after concessions.
ALTER TABLE "invoices" ADD COLUMN IF NOT EXISTS "list_amount" BIGINT;
ALTER TABLE "invoices" ADD COLUMN IF NOT EXISTS "plan_id" text REFERENCES "instalment_plans"("id");
UPDATE "invoices" SET "list_amount" = "amount" WHERE "list_amount" IS NULL;

CREATE TABLE IF NOT EXISTS "invoice_instalments" (
	"id" text PRIMARY KEY NOT NULL,
	"invoice_id" text NOT NULL REFERENCES "invoices"("id"),
	"seq" integer NOT NULL,
	"due_on" BIGINT NOT NULL,
	"amount" BIGINT NOT NULL,
	CONSTRAINT "invoice_instalment_amount_check" CHECK("amount" > 0),
	CONSTRAINT "invoice_instalment_unique" UNIQUE("invoice_id","seq")
);
CREATE INDEX IF NOT EXISTS "invoice_instalment_due_index" ON "invoice_instalments" ("due_on");
-- Every existing invoice gets one instalment for its whole amount, due on the day it was raised.
INSERT INTO "invoice_instalments"("id","invoice_id","seq","due_on","amount")
	SELECT md5('inst:' || i."id"), i."id", 1, i."created", i."amount" FROM "invoices" i
	WHERE i."status" <> 'cancelled' AND NOT EXISTS (SELECT 1 FROM "invoice_instalments" x WHERE x."invoice_id" = i."id");

-- How much of each instalment is covered: money received less refunds fills the oldest instalment first.
CREATE OR REPLACE VIEW "invoice_instalment_status" AS
	SELECT x."id", x."invoice_id", x."seq", x."due_on", x."amount",
		LEAST(x."amount", GREATEST(0, (t."paid" - t."refunded") - COALESCE(SUM(x."amount") OVER (PARTITION BY x."invoice_id" ORDER BY x."seq" ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING), 0)))::bigint AS "paid_amount"
	FROM "invoice_instalments" x JOIN "invoice_totals" t ON t."invoice_id" = x."invoice_id";

CREATE TABLE IF NOT EXISTS "invoice_concessions" (
	"id" text PRIMARY KEY NOT NULL,
	"invoice_id" text NOT NULL REFERENCES "invoices"("id"),
	"kind" text NOT NULL,
	"offer_id" text REFERENCES "offers"("id"),
	"amount" BIGINT NOT NULL,
	"reason" text NOT NULL,
	"status" text NOT NULL DEFAULT 'pending',
	"requested_by" text NOT NULL REFERENCES "students"("id"),
	"decided_by" text REFERENCES "students"("id"),
	"decided_at" BIGINT,
	"created" BIGINT NOT NULL,
	CONSTRAINT "concession_kind_check" CHECK("kind" IN ('offer','manual')),
	CONSTRAINT "concession_amount_check" CHECK("amount" > 0),
	CONSTRAINT "concession_status_check" CHECK("status" IN ('pending','applied','rejected')),
	CONSTRAINT "concession_decision_check" CHECK(("status" = 'pending' AND "decided_by" IS NULL) OR ("status" <> 'pending' AND "decided_by" IS NOT NULL AND "decided_at" IS NOT NULL)),
	-- Maker-checker in the database: more than ₹5,000 is applied only by a different person from the one who asked for it.
	CONSTRAINT "concession_limit_check" CHECK("status" <> 'applied' OR "amount" <= 5000 OR "decided_by" <> "requested_by"),
	CONSTRAINT "concession_rejection_check" CHECK("status" <> 'rejected' OR "decided_by" <> "requested_by")
);
CREATE INDEX IF NOT EXISTS "concession_invoice_index" ON "invoice_concessions" ("invoice_id","created");

-- Replaces the unpaid part of an invoice's schedule in one step. Instalments that are already fully covered stay exactly as they are.
CREATE OR REPLACE FUNCTION "invoice_replan"(inv text, items jsonb) RETURNS void LANGUAGE plpgsql AS $$
DECLARE r record; nxt integer; it jsonb; total bigint;
BEGIN
	SELECT * INTO r FROM "invoices" WHERE "id" = inv FOR UPDATE;
	IF NOT FOUND THEN RAISE EXCEPTION 'invoice_missing'; END IF;
	IF r."status" <> 'due' THEN RAISE EXCEPTION 'invoice_not_open'; END IF;
	DELETE FROM "invoice_instalments" x USING "invoice_instalment_status" s WHERE s."id" = x."id" AND x."invoice_id" = inv AND s."paid_amount" < s."amount";
	SELECT COALESCE(MAX("seq"), 0) INTO nxt FROM "invoice_instalments" WHERE "invoice_id" = inv;
	FOR it IN SELECT * FROM jsonb_array_elements(items) LOOP
		nxt := nxt + 1;
		INSERT INTO "invoice_instalments"("id","invoice_id","seq","due_on","amount") VALUES (md5(random()::text || clock_timestamp()::text || nxt::text), inv, nxt, (it->>'due_on')::bigint, (it->>'amount')::bigint);
	END LOOP;
	SELECT COALESCE(SUM("amount"), 0) INTO total FROM "invoice_instalments" WHERE "invoice_id" = inv;
	IF total <> r."amount" THEN RAISE EXCEPTION 'schedule_total'; END IF;
END $$;

-- Applies a pending concession: lowers the amount payable, takes the reduction off the latest instalments first, and marks the invoice paid if nothing is left to collect.
CREATE OR REPLACE FUNCTION "invoice_apply_concession"(cid text, who text) RETURNS void LANGUAGE plpgsql AS $$
DECLARE c record; r record; paid_amt bigint; new_amt bigint; rem bigint; cut bigint; x record;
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
	UPDATE "invoices" SET "amount" = new_amt, "status" = CASE WHEN new_amt <= paid_amt THEN 'paid' ELSE "status" END WHERE "id" = r."id";
	UPDATE "invoice_concessions" SET "status" = 'applied', "decided_by" = who, "decided_at" = (extract(epoch from now()) * 1000)::bigint WHERE "id" = cid;
END $$;
