-- Additive, lossless import of the verified Sites ledger. Do not rewrite migration 071.
ALTER TABLE finance_accounts ALTER COLUMN opening_paise DROP NOT NULL;
ALTER TABLE finance_accounts ALTER COLUMN balance_paise DROP NOT NULL;
ALTER TABLE finance_accounts ADD COLUMN account_kind text NOT NULL DEFAULT 'unknown' CHECK(account_kind IN ('unknown','bank','cash','wallet','other'));
ALTER TABLE finance_obligations ALTER COLUMN owner_id DROP NOT NULL;
ALTER TABLE finance_obligations ADD COLUMN owner_label text NOT NULL DEFAULT '';
ALTER TABLE finance_obligations ADD COLUMN status text NOT NULL DEFAULT 'open' CHECK(status IN ('open','closed','cancelled'));
ALTER TABLE finance_obligations ADD COLUMN bill_month text CHECK(bill_month ~ '^\d{4}-(0[1-9]|1[0-2])$');
ALTER TABLE finance_obligations ADD COLUMN note text NOT NULL DEFAULT '';
ALTER TABLE finance_obligations ADD COLUMN payroll_month text;
ALTER TABLE finance_obligations ADD COLUMN recurrence_source_id text;
ALTER TABLE finance_obligations ADD COLUMN course_name text;
ALTER TABLE finance_obligations ADD COLUMN enrolment_on date;
ALTER TABLE finance_obligations ADD COLUMN staff_status text CHECK(staff_status IN ('active','relieved'));
ALTER TABLE finance_obligations ADD COLUMN joined_month text;
ALTER TABLE finance_obligations ADD COLUMN person_role text;
ALTER TABLE finance_obligations ADD COLUMN staff_note text;
ALTER TABLE finance_obligations ADD COLUMN billing_cycle_months integer CHECK(billing_cycle_months IN (1,3,12));
ALTER TABLE finance_obligations ADD COLUMN renewal_mode text CHECK(renewal_mode IN ('automatic','manual','unknown'));
ALTER TABLE finance_obligations ADD COLUMN cancellation_on date;
ALTER TABLE finance_obligations ADD COLUMN source_updated_at timestamptz;
ALTER TABLE finance_obligations ADD COLUMN source_updated_by text;
ALTER TABLE finance_obligations ADD COLUMN subject_user_id text REFERENCES students(id);
CREATE INDEX finance_obligation_register ON finance_obligations(category,expected_on,id);
ALTER TABLE finance_obligations ADD COLUMN cash_due date GENERATED ALWAYS AS (
 coalesce(expected_on,CASE WHEN direction='payment' AND bill_month IS NOT NULL THEN make_date(split_part(bill_month,'-',1)::int,split_part(bill_month,'-',2)::int,1) END)
) STORED;
CREATE INDEX finance_upcoming_page ON finance_obligations((coalesce(cash_due,'9999-12-31'::date)),id) WHERE status='open' AND (amount_paise IS NULL OR settled_paise<amount_paise);
ALTER TABLE finance_transactions ALTER COLUMN actor_id DROP NOT NULL;
ALTER TABLE finance_transactions ADD COLUMN source_actor_name text;
ALTER TABLE finance_transactions ADD COLUMN voided boolean NOT NULL DEFAULT false;
ALTER TABLE finance_transactions ADD COLUMN fee_for_id text REFERENCES finance_transactions(id);
ALTER TABLE finance_transactions ADD COLUMN duplicate_reason text NOT NULL DEFAULT '';
ALTER TABLE finance_transactions DROP CONSTRAINT finance_transactions_method_check;
ALTER TABLE finance_transactions ADD CONSTRAINT finance_transactions_method_check CHECK(method IN ('unknown','other','upi','cash','neft','rtgs','imps','bank_transfer','card','gateway','wallet','cleared_cheque','auto_debit','net_banking','debit_card','card_settlement','cheque','autodebit'));
DROP INDEX finance_bank_reference;
-- Legacy duplicate review compares date/amount as well as account, direction and reference.
CREATE UNIQUE INDEX finance_bank_reference ON finance_transactions(account_id,kind,reference,occurred_on,amount_paise)
 WHERE reference<>'' AND kind<>'reversal' AND duplicate_reason='' AND fee_for_id IS NULL AND NOT voided;
CREATE TABLE finance_prior_settlements (
 obligation_id text PRIMARY KEY REFERENCES finance_obligations(id), amount_paise bigint NOT NULL CHECK(amount_paise>=0),
 paid_on date, period text NOT NULL CHECK(period ~ '^\d{4}-(0[1-9]|1[0-2])$'), note text NOT NULL,
 source_id text NOT NULL REFERENCES finance_imports(source_id)
);
CREATE TRIGGER finance_prior_immutable BEFORE UPDATE OR DELETE ON finance_prior_settlements FOR EACH ROW EXECUTE FUNCTION finance_immutable();
CREATE TABLE finance_preferences (
 id text PRIMARY KEY CHECK(id='company'), buffer_paise bigint, checked_through date, verified_paise bigint,
 verified_on date, founding_note text, prior_history text, account_checks jsonb, source_id text REFERENCES finance_imports(source_id)
);
CREATE TABLE finance_budgets (month text NOT NULL, category_group text NOT NULL, amount_paise bigint NOT NULL CHECK(amount_paise>=0), PRIMARY KEY(month,category_group));
CREATE TABLE finance_legacy_records (
 source_id text NOT NULL REFERENCES finance_imports(source_id), record_type text NOT NULL CHECK(record_type IN ('account','entry','plan','settings','budget')),
 record_id text NOT NULL, raw jsonb NOT NULL, PRIMARY KEY(source_id,record_type,record_id)
);
CREATE TRIGGER finance_legacy_records_immutable BEFORE UPDATE OR DELETE ON finance_legacy_records FOR EACH ROW EXECUTE FUNCTION finance_immutable();
ALTER TABLE finance_legacy_audit ADD COLUMN revision integer;
ALTER TABLE finance_legacy_audit ADD COLUMN actor_source_id text;
ALTER TABLE finance_legacy_audit ADD COLUMN actor_name text;
ALTER TABLE finance_legacy_audit ADD COLUMN source_created_at timestamptz;
CREATE UNIQUE INDEX finance_legacy_audit_revision ON finance_legacy_audit(source_id,revision);
-- Operational queries never require full legacy audit snapshots or a whole-ledger document.

-- FOR SHARE requires UPDATE privilege in PostgreSQL. Keep grant rows immutable to the web role;
-- this narrow owner-executed helper only locks and returns an existing role.
CREATE FUNCTION finance_access_role(who text) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE granted text;
BEGIN SELECT role INTO granted FROM public.finance_access WHERE user_id=who FOR SHARE; RETURN granted; END $$;
REVOKE ALL ON FUNCTION finance_access_role(text) FROM PUBLIC;
DO $$ BEGIN IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='adivas_app') THEN GRANT EXECUTE ON FUNCTION finance_access_role(text) TO adivas_app; END IF; END $$;
CREATE OR REPLACE FUNCTION finance_post(who text, p jsonb) RETURNS text LANGUAGE plpgsql AS $$
DECLARE r text; old finance_transactions; a finance_accounts; o finance_obligations;
 ident text := p->>'id'; k text := p->>'kind'; amt bigint := (p->>'amountPaise')::bigint;
 fee bigint := coalesce((p->>'feePaise')::bigint,0); hist boolean := coalesce((p->>'historical')::boolean,false);
 d date := (p->>'date')::date; delta bigint; original finance_transactions;
BEGIN
 SELECT finance_access_role(who) INTO r;
 IF r IS NULL OR r NOT IN ('md','administration') THEN RAISE EXCEPTION 'finance_forbidden'; END IF;
 IF length(coalesce(p->>'requestKey','')) NOT BETWEEN 8 AND 120 THEN RAISE EXCEPTION 'finance_invalid_request_key'; END IF;
 IF length(coalesce(p->>'duplicateReason','')) BETWEEN 1 AND 2 THEN RAISE EXCEPTION 'finance_duplicate_reason_required'; END IF;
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
 IF k<>'transfer' AND k<>'reversal' THEN
  IF p->>'method'='cash' AND a.account_kind NOT IN ('unknown','cash') THEN RAISE EXCEPTION 'finance_cash_account_required'; END IF;
  IF p->>'method' NOT IN ('unknown','other','cash') AND a.account_kind='cash' THEN RAISE EXCEPTION 'finance_digital_account_required'; END IF;
  IF p->>'method' IN ('neft','rtgs','imps','bank_transfer','net_banking','debit_card','card','cleared_cheque','cheque','card_settlement','gateway','autodebit','auto_debit') AND a.account_kind='wallet' THEN RAISE EXCEPTION 'finance_bank_account_required'; END IF;
  IF p->>'method' IN ('gateway','card_settlement') AND k NOT IN ('receipt','funding','loan') THEN RAISE EXCEPTION 'finance_receipt_settlement_only'; END IF;
  IF p->>'method'='debit_card' AND k IN ('receipt','funding','loan') THEN RAISE EXCEPTION 'finance_card_settlement_required'; END IF;
 END IF;
 IF hist AND (r<>'md' OR d>=a.opening_on) THEN RAISE EXCEPTION 'finance_invalid_historical'; END IF;
 IF a.opening_paise IS NULL OR a.balance_paise IS NULL THEN RAISE EXCEPTION 'finance_opening_unknown'; END IF;
 IF NOT hist AND d<a.opening_on THEN RAISE EXCEPTION 'finance_before_opening'; END IF;
 IF k='transfer' AND (NOT EXISTS(SELECT 1 FROM finance_accounts WHERE id=p->>'targetAccountId' AND opening_on<=d AND opening_paise IS NOT NULL AND balance_paise IS NOT NULL) OR hist) THEN RAISE EXCEPTION 'finance_invalid_transfer'; END IF;
 IF p->>'obligationId' IS NOT NULL THEN
  SELECT * INTO o FROM finance_obligations WHERE id=p->>'obligationId' FOR UPDATE;
  IF NOT FOUND OR o.direction<>(CASE WHEN k IN ('funding','loan') THEN 'receipt' ELSE k END) OR o.amount_paise IS NULL OR o.settled_paise+amt>o.amount_paise OR o.status<>'open' OR hist THEN RAISE EXCEPTION 'finance_settlement_conflict'; END IF;
  IF o.category<>p->>'category' OR o.allocation<>p->>'allocation' THEN RAISE EXCEPTION 'finance_link_fields'; END IF;
  UPDATE finance_obligations SET settled_paise=settled_paise+amt,version=version+1 WHERE id=o.id;
 END IF;
 delta := CASE WHEN k IN ('receipt','funding','loan') THEN amt-fee ELSE -amt END;
 IF k='reversal' THEN
  IF r<>'md' OR length(coalesce(p->>'note',''))<8 OR hist THEN RAISE EXCEPTION 'finance_reversal_forbidden'; END IF;
  SELECT * INTO original FROM finance_transactions WHERE id=p->>'reversalOf' FOR UPDATE;
  IF NOT FOUND OR original.kind IN ('reversal','transfer') OR original.voided OR original.fee_for_id IS NOT NULL OR EXISTS(SELECT 1 FROM finance_transactions linked WHERE linked.fee_for_id=original.id AND NOT linked.voided) OR original.historical OR original.category<>p->>'category' OR original.allocation<>p->>'allocation' OR original.account_id<>a.id OR original.amount_paise<>amt OR original.occurred_on>d THEN RAISE EXCEPTION 'finance_invalid_reversal'; END IF;
  delta := CASE WHEN original.kind IN ('receipt','funding','loan') THEN -(original.amount_paise-original.fee_paise) ELSE original.amount_paise END;
  IF original.obligation_id IS NOT NULL THEN
   UPDATE finance_obligations SET settled_paise=settled_paise-original.amount_paise,version=version+1 WHERE id=original.obligation_id;
  END IF;
 END IF;
 INSERT INTO finance_transactions(id,request_key,payload,kind,account_id,target_account_id,occurred_on,amount_paise,fee_paise,category,counterparty,allocation,method,reference,note,obligation_id,reversal_of,historical,actor_id,duplicate_reason)
 VALUES(ident,p->>'requestKey',p-'id',k,a.id,p->>'targetAccountId',d,amt,fee,p->>'category',p->>'counterparty',p->>'allocation',p->>'method',coalesce(p->>'reference',''),coalesce(p->>'note',''),p->>'obligationId',p->>'reversalOf',hist,who,coalesce(p->>'duplicateReason',''));
 IF NOT hist THEN
  UPDATE finance_accounts SET balance_paise=balance_paise+delta,version=version+1 WHERE id=a.id;
  IF k='transfer' THEN UPDATE finance_accounts SET balance_paise=balance_paise+amt,version=version+1 WHERE id=p->>'targetAccountId'; END IF;
 END IF;
 INSERT INTO finance_audit(actor_id,action,resource,after_data) VALUES(who,'post',ident,p);
 RETURN ident;
END $$;
-- Same conservative timing as the verified source: stale collections are excluded, month-only bills reserve from month start.
CREATE FUNCTION finance_forecast_rows(as_of date) RETURNS TABLE(period text,starts_on date,ends_on date,receipts bigint,payments bigint,balance bigint) LANGUAGE sql STABLE AS $$
 WITH cash AS (
  SELECT CASE WHEN count(*)>0 AND bool_and(balance_paise IS NOT NULL AND opening_on<=as_of) THEN sum(balance_paise)::bigint END AS available FROM finance_accounts
 ), actual AS (
  SELECT coalesce(sum(CASE WHEN t.kind IN ('receipt','funding','loan') THEN t.amount_paise WHEN t.kind='reversal' AND o.kind IN ('receipt','funding','loan') THEN -o.amount_paise ELSE 0 END),0)::bigint AS received,
  coalesce(sum(CASE WHEN t.kind='payment' THEN t.amount_paise WHEN t.kind='receipt' THEN t.fee_paise WHEN t.kind='reversal' AND o.kind='payment' THEN -o.amount_paise WHEN t.kind='reversal' AND o.kind='receipt' THEN -o.fee_paise ELSE 0 END),0)::bigint AS paid
  FROM finance_transactions t LEFT JOIN finance_transactions o ON o.id=t.reversal_of
  WHERE t.occurred_on BETWEEN date_trunc('month',as_of)::date AND as_of AND NOT t.historical AND NOT t.voided
 ), flows AS (
  SELECT direction,amount_paise-settled_paise AS amount,
   greatest(cash_due,as_of) AS due
  FROM finance_obligations WHERE status='open' AND amount_paise>settled_paise
   AND cash_due IS NOT NULL
   AND (direction='payment' OR (certainty='confirmed' AND expected_on>=as_of))
 ), buckets AS (
  SELECT 'weekly'::text AS period,as_of+n*7 AS starts_on,as_of+n*7+6 AS ends_on FROM generate_series(0,12) n
  UNION ALL SELECT 'monthly', (date_trunc('month',as_of)+n*interval '1 month')::date,(date_trunc('month',as_of)+(n+1)*interval '1 month'-interval '1 day')::date FROM generate_series(0,11) n
 ), sums AS (
  SELECT b.period,b.starts_on,b.ends_on,
  (coalesce(sum(f.amount) FILTER(WHERE f.direction='receipt'),0)+CASE WHEN b.period='monthly' AND b.starts_on=date_trunc('month',as_of)::date THEN (SELECT received FROM actual) ELSE 0 END)::bigint AS receipts,
  (coalesce(sum(f.amount) FILTER(WHERE f.direction='payment'),0)+CASE WHEN b.period='monthly' AND b.starts_on=date_trunc('month',as_of)::date THEN (SELECT paid FROM actual) ELSE 0 END)::bigint AS payments
  FROM buckets b LEFT JOIN flows f ON f.due BETWEEN b.starts_on AND b.ends_on GROUP BY b.period,b.starts_on,b.ends_on
 ) SELECT s.period,s.starts_on,s.ends_on,s.receipts,s.payments,
 ((SELECT available FROM cash)-CASE WHEN s.period='monthly' THEN (SELECT received-paid FROM actual) ELSE 0 END+sum(s.receipts-s.payments) OVER(PARTITION BY s.period ORDER BY s.starts_on))::bigint AS balance
 FROM sums s ORDER BY s.period,s.starts_on;
$$;
CREATE INDEX finance_register_party ON finance_obligations(category,counterparty,id);
CREATE INDEX finance_legacy_actor_action ON finance_legacy_audit(source_created_at DESC,legacy_id DESC);

CREATE OR REPLACE FUNCTION finance_revise(who text, ident text, base integer, expected date, reason text) RETURNS integer LANGUAGE plpgsql AS $$
DECLARE r text; before_row finance_obligations;
BEGIN
 SELECT finance_access_role(who) INTO r;
 IF r IS NULL OR r NOT IN ('md','administration') THEN RAISE EXCEPTION 'finance_forbidden'; END IF;
 IF length(reason)<8 THEN RAISE EXCEPTION 'finance_reason_required'; END IF;
 SELECT * INTO before_row FROM finance_obligations WHERE id=ident FOR UPDATE;
 IF NOT FOUND OR before_row.version<>base THEN RAISE EXCEPTION 'finance_version_conflict'; END IF;
 UPDATE finance_obligations SET expected_on=expected,version=version+1 WHERE id=ident;
 INSERT INTO finance_audit(actor_id,action,resource,before_data,after_data) VALUES(who,'expected-date',ident,to_jsonb(before_row),jsonb_build_object('expectedOn',expected,'reason',reason,'version',base+1));
 RETURN base+1;
END $$;

CREATE OR REPLACE FUNCTION finance_generate(who text, until_on date) RETURNS integer LANGUAGE plpgsql AS $$
DECLARE r text; inserted integer;
BEGIN
 SELECT finance_access_role(who) INTO r;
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
-- Grant changes invalidate both school and finance sessions, including sessions made before MFA became required.
CREATE TABLE finance_access_history (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, db_operator text NOT NULL, before_data jsonb, after_data jsonb,
 changed_at timestamptz NOT NULL DEFAULT now()
);
CREATE TRIGGER finance_access_history_immutable BEFORE UPDATE OR DELETE ON finance_access_history FOR EACH ROW EXECUTE FUNCTION finance_immutable();
CREATE FUNCTION finance_access_changed() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
BEGIN
 DELETE FROM public.sessions WHERE student_id=coalesce(NEW.user_id,OLD.user_id);
 IF TG_OP='UPDATE' AND NEW.user_id<>OLD.user_id THEN DELETE FROM public.sessions WHERE student_id=OLD.user_id; END IF;
 INSERT INTO public.finance_access_history(db_operator,before_data,after_data) VALUES(session_user,to_jsonb(OLD),to_jsonb(NEW));
 RETURN coalesce(NEW,OLD);
END $$;
CREATE TRIGGER finance_access_revoke_sessions AFTER INSERT OR UPDATE OR DELETE ON finance_access FOR EACH ROW EXECUTE FUNCTION finance_access_changed();
DO $$ BEGIN IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='adivas_app') THEN
 GRANT USAGE, SELECT ON SEQUENCE finance_access_history_id_seq TO adivas_app;
 REVOKE INSERT,UPDATE,DELETE,TRUNCATE ON finance_access_history FROM adivas_app;
END IF; END $$;
-- mfa_ok also denotes password-only sessions for roles without MFA. Company finance requires proof of a real factor.
ALTER TABLE sessions ADD COLUMN mfa_verified_at bigint;

CREATE INDEX finance_history_recorded ON finance_transactions(occurred_on DESC,created_at DESC,id DESC);
