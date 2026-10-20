-- 1) Archive instead of permanent delete: a removed batch (with its unheld classes and timetable) or holiday is copied here first.
CREATE TABLE "archived_records" (
	"id" text PRIMARY KEY NOT NULL,
	"kind" text NOT NULL,
	"record_id" text NOT NULL,
	"snapshot" jsonb NOT NULL,
	"archived_by" text NOT NULL REFERENCES "students"("id"),
	"archived_at" BIGINT NOT NULL,
	CONSTRAINT "archived_kind_check" CHECK("kind" IN ('batch','holiday'))
);
CREATE INDEX "archived_kind_index" ON "archived_records" ("kind","archived_at");

-- 2) A richer, tamper-resistant audit log.
--    detail: what changed (old and new values where useful). seq: insertion order.
--    hash: SHA-256 over this row and the previous row's hash, so removing or altering any past row breaks the chain (lib/audit-chain.ts verifies it).
--    Triggers set the hash on insert and refuse UPDATE, DELETE and TRUNCATE. The app's database user does not own the table, so it cannot switch the triggers off.
ALTER TABLE "audit" ADD COLUMN "detail" jsonb NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE "audit" ADD COLUMN "seq" bigserial;
ALTER TABLE "audit" ADD COLUMN "prev_hash" text NOT NULL DEFAULT '';
ALTER TABLE "audit" ADD COLUMN "hash" text NOT NULL DEFAULT '';
CREATE UNIQUE INDEX "audit_seq_index" ON "audit" ("seq");

CREATE FUNCTION "audit_row_hash"(prev text, a "audit") RETURNS text LANGUAGE sql IMMUTABLE AS $$
  SELECT encode(sha256(convert_to(prev || '|' || a.id || '|' || a.actor || '|' || a.role || '|' || a.action || '|' || a.resource || '|' || a.created::text || '|' || a.detail::text, 'UTF8')), 'hex')
$$;

-- Chain the rows that already exist, in insertion order.
DO $$
DECLARE r "audit"; prev text := '';
BEGIN
  FOR r IN SELECT * FROM "audit" ORDER BY "seq" LOOP
    UPDATE "audit" SET "prev_hash" = prev, "hash" = "audit_row_hash"(prev, r) WHERE "id" = r.id;
    prev := "audit_row_hash"(prev, r);
  END LOOP;
END $$;

CREATE FUNCTION "audit_chain_insert"() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE prev text;
BEGIN
  PERFORM pg_advisory_xact_lock(724110);   -- one writer at a time, so two inserts never claim the same previous hash
  SELECT "hash" INTO prev FROM "audit" ORDER BY "seq" DESC LIMIT 1;
  NEW."prev_hash" := COALESCE(prev, '');
  NEW."hash" := "audit_row_hash"(NEW."prev_hash", NEW);
  RETURN NEW;
END $$;
CREATE TRIGGER "audit_chain_before_insert" BEFORE INSERT ON "audit" FOR EACH ROW EXECUTE FUNCTION "audit_chain_insert"();

CREATE FUNCTION "audit_refuse_change"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'Audit records cannot be changed or removed.'; END $$;
CREATE TRIGGER "audit_no_update_delete" BEFORE UPDATE OR DELETE ON "audit" FOR EACH ROW EXECUTE FUNCTION "audit_refuse_change"();
CREATE TRIGGER "audit_no_truncate" BEFORE TRUNCATE ON "audit" FOR EACH STATEMENT EXECUTE FUNCTION "audit_refuse_change"();
