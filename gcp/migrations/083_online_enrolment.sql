-- Online enrolment with a payment gateway. Additive only.
-- The system account stands in as "who" for the invoice, payment and seat an online payment creates. It cannot sign in (inactive, no usable password) and receives no notifications.
INSERT INTO "students"("id","name","email","phone","place","password_hash","salt","must_change","active","created","role","audience")
	SELECT 'system-online','Online enrolment (system)','online-enrolment@system.invalid','0000000000','System','!','!',1,0,(extract(epoch from now())*1000)::bigint,'finance_admin','college'
	WHERE NOT EXISTS (SELECT 1 FROM "students" WHERE "id" = 'system-online');

-- One row per attempt to pay online. Amounts are whole rupees. A payment id from the gateway is accepted once, so a repeated or forged notification can never enrol or credit twice.
CREATE TABLE IF NOT EXISTS "payment_orders" (
	"id" text PRIMARY KEY NOT NULL,
	"provider" text NOT NULL,
	"mode" text NOT NULL DEFAULT 'mock',
	"status" text NOT NULL DEFAULT 'created',
	"amount" BIGINT NOT NULL,
	"fee_amount" BIGINT NOT NULL,
	"currency" text NOT NULL DEFAULT 'INR',
	"course_id" text NOT NULL REFERENCES "courses"("id"),
	"batch_id" text REFERENCES "batches"("id"),
	"plan_id" text REFERENCES "instalment_plans"("id"),
	"name" text NOT NULL,
	"email" text NOT NULL,
	"phone" text NOT NULL,
	"place" text NOT NULL DEFAULT '',
	"audience" text NOT NULL DEFAULT 'college',
	"provider_order_id" text NOT NULL,
	"provider_payment_id" text,
	"student_id" text REFERENCES "students"("id"),
	"application_id" text REFERENCES "applications"("id"),
	"invoice_id" text REFERENCES "invoices"("id"),
	"receipt_no" text,
	"failure_reason" text NOT NULL DEFAULT '',
	"created" BIGINT NOT NULL,
	"processing_at" BIGINT,
	"paid_at" BIGINT,
	"expires" BIGINT NOT NULL,
	CONSTRAINT "payment_order_status_check" CHECK("status" IN ('created','processing','paid','failed','cancelled','review')),
	CONSTRAINT "payment_order_amount_check" CHECK("amount" > 0),
	CONSTRAINT "payment_order_provider_check" CHECK("provider" IN ('razorpay','cashfree','zohopayments','jodo'))
);
CREATE UNIQUE INDEX IF NOT EXISTS "payment_order_provider_order" ON "payment_orders" ("provider","provider_order_id");
CREATE UNIQUE INDEX IF NOT EXISTS "payment_order_provider_payment" ON "payment_orders" ("provider","provider_payment_id") WHERE "provider_payment_id" IS NOT NULL;
CREATE INDEX IF NOT EXISTS "payment_order_status_index" ON "payment_orders" ("status","created");
