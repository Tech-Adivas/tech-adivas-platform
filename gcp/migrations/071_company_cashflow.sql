-- Company finance is separate from school role permissions. Grants require an operator-reviewed decision.
CREATE TABLE finance_access (
 user_id text PRIMARY KEY REFERENCES students(id), role text NOT NULL CHECK(role IN ('md','administration','accountant'))
);
CREATE TABLE finance_accounts (
 id text PRIMARY KEY, name text NOT NULL UNIQUE, opening_on date NOT NULL,
 opening_paise bigint NOT NULL CHECK(abs(opening_paise)<=9000000000000),
 balance_paise bigint NOT NULL CHECK(abs(balance_paise)<=9000000000000), version integer NOT NULL DEFAULT 1
);
CREATE TABLE finance_obligations (
 id text PRIMARY KEY, direction text NOT NULL CHECK(direction IN ('receipt','payment')),
 amount_paise bigint CHECK(amount_paise>0 AND amount_paise<=9000000000000), settled_paise bigint NOT NULL DEFAULT 0 CHECK(settled_paise>=0),
 original_due date, expected_on date, owner_id text NOT NULL REFERENCES students(id), counterparty text NOT NULL,
 category text NOT NULL, allocation text NOT NULL CHECK(allocation IN ('education','software','shared')),
 certainty text NOT NULL CHECK(certainty IN ('confirmed','likely','uncertain')), version integer NOT NULL DEFAULT 1,
 source_type text, source_id text, UNIQUE(source_type,source_id), CHECK(amount_paise IS NULL OR settled_paise<=amount_paise)
);
CREATE INDEX finance_obligations_due ON finance_obligations(expected_on,id) WHERE amount_paise IS NULL OR settled_paise<amount_paise;
CREATE TABLE finance_transactions (
 id text PRIMARY KEY, request_key text NOT NULL UNIQUE, payload jsonb NOT NULL,
 kind text NOT NULL CHECK(kind IN ('receipt','payment','transfer','funding','loan','reversal')),
 account_id text NOT NULL REFERENCES finance_accounts(id), target_account_id text REFERENCES finance_accounts(id),
 occurred_on date NOT NULL, amount_paise bigint NOT NULL CHECK(amount_paise>0 AND amount_paise<=9000000000000),
 fee_paise bigint NOT NULL DEFAULT 0 CHECK(fee_paise>=0 AND fee_paise<amount_paise),
 category text NOT NULL, counterparty text NOT NULL, allocation text NOT NULL CHECK(allocation IN ('education','software','shared')),
 method text NOT NULL CHECK(method IN ('upi','cash','neft','rtgs','imps','bank_transfer','card','gateway','wallet','cleared_cheque','auto_debit')),
 reference text NOT NULL DEFAULT '', note text NOT NULL DEFAULT '', obligation_id text REFERENCES finance_obligations(id),
 reversal_of text UNIQUE REFERENCES finance_transactions(id), historical boolean NOT NULL DEFAULT false,
 write_xid xid8 NOT NULL DEFAULT pg_current_xact_id(),
 actor_id text NOT NULL REFERENCES students(id), created_at timestamptz NOT NULL DEFAULT now(),
 CHECK((kind='transfer')=(target_account_id IS NOT NULL)), CHECK(target_account_id IS NULL OR account_id<>target_account_id),
 CHECK(fee_paise=0 OR kind='receipt'), CHECK((kind='reversal')=(reversal_of IS NOT NULL))
);
CREATE INDEX finance_history_date ON finance_transactions(occurred_on DESC,id DESC);
CREATE INDEX finance_history_account ON finance_transactions(account_id,occurred_on DESC,id DESC);
CREATE UNIQUE INDEX finance_bank_reference ON finance_transactions(account_id,reference) WHERE reference<>'' AND kind<>'reversal';
CREATE TABLE finance_audit (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, actor_id text NOT NULL REFERENCES students(id),
 action text NOT NULL, resource text NOT NULL, before_data jsonb, after_data jsonb, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE FUNCTION finance_immutable() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'Finance history is immutable; use a linked reversal'; END $$;
CREATE TRIGGER finance_transactions_immutable BEFORE UPDATE OR DELETE ON finance_transactions FOR EACH ROW EXECUTE FUNCTION finance_immutable();
CREATE TRIGGER finance_audit_immutable BEFORE UPDATE OR DELETE ON finance_audit FOR EACH ROW EXECUTE FUNCTION finance_immutable();
-- One database call is one transaction, including permission, locks, settlement, balance and audit.
CREATE FUNCTION finance_post(who text, p jsonb) RETURNS text LANGUAGE plpgsql AS $$
DECLARE r text; old finance_transactions; a finance_accounts; o finance_obligations;
 ident text := p->>'id'; k text := p->>'kind'; amt bigint := (p->>'amountPaise')::bigint;
 fee bigint := coalesce((p->>'feePaise')::bigint,0); hist boolean := coalesce((p->>'historical')::boolean,false);
 d date := (p->>'date')::date; delta bigint; original finance_transactions;
BEGIN
 SELECT role INTO r FROM finance_access WHERE user_id=who FOR SHARE;
 IF r IS NULL OR r NOT IN ('md','administration') THEN RAISE EXCEPTION 'finance_forbidden'; END IF;
 IF length(coalesce(p->>'requestKey','')) NOT BETWEEN 8 AND 120 THEN RAISE EXCEPTION 'finance_invalid_request_key'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(p->>'requestKey',7101));
 SELECT * INTO old FROM finance_transactions WHERE request_key=p->>'requestKey';
 IF FOUND THEN
  IF old.payload <> (p-'id') OR old.actor_id<>who THEN RAISE EXCEPTION 'finance_idempotency_conflict'; END IF;
  RETURN old.id;
 END IF;
 IF k NOT IN ('receipt','payment','transfer','funding','loan','reversal') OR amt IS NULL OR amt<=0 OR d IS NULL OR d>(now() AT TIME ZONE 'Asia/Kolkata')::date THEN RAISE EXCEPTION 'finance_invalid_transaction'; END IF;
 -- Consistent account lock order prevents transfer deadlocks.
 PERFORM id FROM finance_accounts WHERE id IN (p->>'accountId',p->>'targetAccountId') ORDER BY id FOR UPDATE;
 SELECT * INTO a FROM finance_accounts WHERE id=p->>'accountId';
 IF NOT FOUND THEN RAISE EXCEPTION 'finance_account_missing'; END IF;
 IF hist AND (r<>'md' OR d>=a.opening_on) THEN RAISE EXCEPTION 'finance_invalid_historical'; END IF;
 IF NOT hist AND d<a.opening_on THEN RAISE EXCEPTION 'finance_before_opening'; END IF;
 IF k='transfer' AND (NOT EXISTS(SELECT 1 FROM finance_accounts WHERE id=p->>'targetAccountId' AND opening_on<=d) OR hist) THEN RAISE EXCEPTION 'finance_invalid_transfer'; END IF;
 IF p->>'obligationId' IS NOT NULL THEN
  SELECT * INTO o FROM finance_obligations WHERE id=p->>'obligationId' FOR UPDATE;
  IF NOT FOUND OR o.direction<>k OR o.amount_paise IS NULL OR o.settled_paise+amt>o.amount_paise OR hist THEN RAISE EXCEPTION 'finance_settlement_conflict'; END IF;
  UPDATE finance_obligations SET settled_paise=settled_paise+amt,version=version+1 WHERE id=o.id;
 END IF;
 delta := CASE WHEN k IN ('receipt','funding','loan') THEN amt-fee ELSE -amt END;
 IF k='reversal' THEN
  IF r<>'md' OR length(coalesce(p->>'note',''))<8 OR hist THEN RAISE EXCEPTION 'finance_reversal_forbidden'; END IF;
  SELECT * INTO original FROM finance_transactions WHERE id=p->>'reversalOf' FOR UPDATE;
  IF NOT FOUND OR original.kind IN ('reversal','transfer') OR original.historical OR original.account_id<>a.id OR original.amount_paise<>amt OR original.occurred_on>d THEN RAISE EXCEPTION 'finance_invalid_reversal'; END IF;
  delta := CASE WHEN original.kind IN ('receipt','funding','loan') THEN -(original.amount_paise-original.fee_paise) ELSE original.amount_paise END;
  IF original.obligation_id IS NOT NULL THEN
   UPDATE finance_obligations SET settled_paise=settled_paise-original.amount_paise,version=version+1 WHERE id=original.obligation_id;
  END IF;
 END IF;
 INSERT INTO finance_transactions(id,request_key,payload,kind,account_id,target_account_id,occurred_on,amount_paise,fee_paise,category,counterparty,allocation,method,reference,note,obligation_id,reversal_of,historical,actor_id)
 VALUES(ident,p->>'requestKey',p-'id',k,a.id,p->>'targetAccountId',d,amt,fee,p->>'category',p->>'counterparty',p->>'allocation',p->>'method',coalesce(p->>'reference',''),coalesce(p->>'note',''),p->>'obligationId',p->>'reversalOf',hist,who);
 IF NOT hist THEN
  UPDATE finance_accounts SET balance_paise=balance_paise+delta,version=version+1 WHERE id=a.id;
  IF k='transfer' THEN UPDATE finance_accounts SET balance_paise=balance_paise+amt,version=version+1 WHERE id=p->>'targetAccountId'; END IF;
 END IF;
 INSERT INTO finance_audit(actor_id,action,resource,after_data) VALUES(who,'post',ident,p);
 RETURN ident;
END $$;
CREATE FUNCTION finance_revise(who text, ident text, base integer, expected date, reason text) RETURNS integer LANGUAGE plpgsql AS $$
DECLARE r text; before_row finance_obligations;
BEGIN
 SELECT role INTO r FROM finance_access WHERE user_id=who FOR SHARE;
 IF r IS NULL OR r NOT IN ('md','administration') THEN RAISE EXCEPTION 'finance_forbidden'; END IF;
 IF length(reason)<8 THEN RAISE EXCEPTION 'finance_reason_required'; END IF;
 SELECT * INTO before_row FROM finance_obligations WHERE id=ident FOR UPDATE;
 IF NOT FOUND OR before_row.version<>base THEN RAISE EXCEPTION 'finance_version_conflict'; END IF;
 UPDATE finance_obligations SET expected_on=expected,version=version+1 WHERE id=ident;
 INSERT INTO finance_audit(actor_id,action,resource,before_data,after_data) VALUES(who,'expected-date',ident,to_jsonb(before_row),jsonb_build_object('expectedOn',expected,'reason',reason,'version',base+1));
 RETURN base+1;
END $$;
-- The web role may read grants; only an operator/migrator can assign company-finance access.
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='adivas_app') THEN
  REVOKE INSERT,UPDATE,DELETE,TRUNCATE ON finance_access FROM adivas_app;
 END IF;
END $$;
CREATE TABLE finance_login_codes (
 code_hash text PRIMARY KEY, state_hash text NOT NULL, source_session text NOT NULL REFERENCES sessions(hash) ON DELETE CASCADE,
 expires bigint NOT NULL
);
CREATE INDEX finance_login_expiry ON finance_login_codes(expires);
-- Recurrence is explicitly configured; importing a past expense never creates a recurrence.
CREATE TABLE finance_recurrences (
 id text PRIMARY KEY, label text NOT NULL, direction text NOT NULL CHECK(direction IN ('receipt','payment')),
 amount_paise bigint CHECK(amount_paise>0 AND amount_paise<=9000000000000),
 cadence text NOT NULL CHECK(cadence IN ('monthly','annual','usage_monthly')),
 first_due date NOT NULL, ends_on date, owner_id text NOT NULL REFERENCES students(id),
 category text NOT NULL, allocation text NOT NULL CHECK(allocation IN ('education','software','shared')),
 reminder_days integer NOT NULL DEFAULT 7 CHECK(reminder_days BETWEEN 0 AND 90),
 CHECK(ends_on IS NULL OR ends_on>=first_due)
);
CREATE FUNCTION finance_generate(who text, until_on date) RETURNS integer LANGUAGE plpgsql AS $$
DECLARE r text; inserted integer;
BEGIN
 SELECT role INTO r FROM finance_access WHERE user_id=who FOR SHARE;
 IF r IS NULL OR r NOT IN ('md','administration') THEN RAISE EXCEPTION 'finance_forbidden'; END IF;
 IF until_on IS NULL OR until_on>(now() AT TIME ZONE 'Asia/Kolkata')::date+366 THEN RAISE EXCEPTION 'finance_horizon'; END IF;
 INSERT INTO finance_obligations(id,direction,amount_paise,original_due,expected_on,owner_id,counterparty,category,allocation,certainty,source_type,source_id)
 SELECT 'rec:'||s.id||':'||d::date,s.direction,s.amount_paise,d::date,d::date,s.owner_id,s.label,s.category,s.allocation,'confirmed','recurrence',s.id||':'||d::date
 FROM finance_recurrences s CROSS JOIN LATERAL generate_series(0,1200) n
 CROSS JOIN LATERAL (SELECT s.first_due+(CASE WHEN s.cadence='annual' THEN interval '1 year' ELSE interval '1 month' END)*n AS d) dates
 WHERE d<=until_on AND (s.ends_on IS NULL OR d<=s.ends_on)
 ON CONFLICT(source_type,source_id) DO NOTHING;
 GET DIAGNOSTICS inserted=ROW_COUNT;
 INSERT INTO finance_audit(actor_id,action,resource,after_data) VALUES(who,'generate-recurrence','recurrences',jsonb_build_object('until',until_on,'inserted',inserted));
 RETURN inserted;
END $$;
CREATE TABLE finance_imports (
 source_id text PRIMARY KEY, sha256 text NOT NULL, report jsonb NOT NULL, imported_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE finance_legacy_audit (
 source_id text NOT NULL REFERENCES finance_imports(source_id), legacy_id text NOT NULL, raw jsonb NOT NULL,
 PRIMARY KEY(source_id,legacy_id)
);
CREATE TRIGGER finance_legacy_audit_immutable BEFORE UPDATE OR DELETE ON finance_legacy_audit FOR EACH ROW EXECUTE FUNCTION finance_immutable();
CREATE TABLE finance_export_jobs (
 id text PRIMARY KEY, requested_by text NOT NULL REFERENCES students(id), snapshot pg_snapshot NOT NULL DEFAULT pg_current_snapshot(), created_at timestamptz NOT NULL DEFAULT now(),
 status text NOT NULL DEFAULT 'queued' CHECK(status IN ('queued','working','complete','failed')),
 cursor_date date, cursor_id text, processed integer NOT NULL DEFAULT 0, parts integer NOT NULL DEFAULT 0,
 expires_at timestamptz NOT NULL DEFAULT now()+interval '1 day'
);
CREATE INDEX finance_export_pending ON finance_export_jobs(created_at) WHERE status IN ('queued','working');
CREATE TABLE finance_export_parts (
 job_id text NOT NULL REFERENCES finance_export_jobs(id) ON DELETE CASCADE, part integer NOT NULL, csv text NOT NULL,
 PRIMARY KEY(job_id,part)
);

DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='adivas_app') THEN
  GRANT USAGE, SELECT ON SEQUENCE finance_audit_id_seq TO adivas_app;
 END IF;
END $$;
