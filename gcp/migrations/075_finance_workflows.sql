-- Reviewable email suggestions and auditable editing of unpaid items. No existing rows are rewritten.
CREATE TABLE finance_email_candidates (
 id text PRIMARY KEY, mailbox text NOT NULL, message_id text NOT NULL,
 sender text NOT NULL, subject text NOT NULL, received_at timestamptz NOT NULL,
 excerpt text NOT NULL CHECK(length(excerpt)<=4000), suggestion jsonb NOT NULL,
 status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','saved','dismissed')),
 transaction_id text REFERENCES finance_transactions(id), reviewed_by text REFERENCES students(id),
 reviewed_at timestamptz, reason text, created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(mailbox,message_id)
);
CREATE INDEX finance_email_pending ON finance_email_candidates(created_at DESC,id DESC) WHERE status='pending';
CREATE TABLE finance_email_sync (
 mailbox text PRIMARY KEY, query text NOT NULL, page_token text, synced_at timestamptz NOT NULL DEFAULT now()
);
CREATE FUNCTION finance_email_save(who text, candidate text, p jsonb) RETURNS text LANGUAGE plpgsql AS $$
DECLARE c finance_email_candidates; ident text;
BEGIN
 IF finance_access_role(who) IS NULL OR finance_access_role(who) NOT IN ('md','administration') THEN RAISE EXCEPTION 'finance_forbidden'; END IF;
 SELECT * INTO c FROM finance_email_candidates WHERE id=candidate FOR UPDATE;
 IF NOT FOUND OR c.status='dismissed' THEN RAISE EXCEPTION 'finance_email_unavailable'; END IF;
 IF c.status='saved' THEN
  IF EXISTS(SELECT 1 FROM finance_transactions WHERE id=c.transaction_id AND actor_id=who AND payload=(p-'id')) THEN RETURN c.transaction_id; END IF;
  RAISE EXCEPTION 'finance_email_already_saved';
 END IF;
 IF p->>'requestKey'<>'email:'||candidate OR p->>'kind' NOT IN ('receipt','payment') OR coalesce((p->>'historical')::boolean,false) THEN RAISE EXCEPTION 'finance_email_invalid'; END IF;
 ident:=finance_post(who,p);
 UPDATE finance_email_candidates SET status='saved',transaction_id=ident,reviewed_by=who,reviewed_at=now() WHERE id=candidate;
 INSERT INTO finance_audit(actor_id,action,resource,after_data) VALUES(who,'email-save',candidate,jsonb_build_object('transactionId',ident));
 RETURN ident;
END $$;
CREATE FUNCTION finance_email_dismiss(who text, candidate text, explanation text) RETURNS void LANGUAGE plpgsql AS $$
DECLARE c finance_email_candidates;
BEGIN
 IF finance_access_role(who) IS NULL OR finance_access_role(who) NOT IN ('md','administration') THEN RAISE EXCEPTION 'finance_forbidden'; END IF;
 IF length(trim(explanation)) NOT BETWEEN 8 AND 2000 THEN RAISE EXCEPTION 'finance_reason_required'; END IF;
 SELECT * INTO c FROM finance_email_candidates WHERE id=candidate FOR UPDATE;
 IF NOT FOUND OR c.status<>'pending' THEN RAISE EXCEPTION 'finance_email_unavailable'; END IF;
 UPDATE finance_email_candidates SET status='dismissed',reason=explanation,reviewed_by=who,reviewed_at=now() WHERE id=candidate;
 INSERT INTO finance_audit(actor_id,action,resource,after_data) VALUES(who,'email-dismiss',candidate,jsonb_build_object('reason',explanation));
END $$;
CREATE FUNCTION finance_obligation_edit(who text, ident text, base integer, p jsonb) RETURNS integer LANGUAGE plpgsql AS $$
DECLARE old finance_obligations; amount bigint; expected date;
BEGIN
 IF finance_access_role(who) IS NULL OR finance_access_role(who) NOT IN ('md','administration') THEN RAISE EXCEPTION 'finance_forbidden'; END IF;
 IF length(trim(coalesce(p->>'reason',''))) NOT BETWEEN 8 AND 2000 THEN RAISE EXCEPTION 'finance_reason_required'; END IF;
 SELECT * INTO old FROM finance_obligations WHERE id=ident FOR UPDATE;
 IF NOT FOUND OR old.version<>base OR old.status<>'open' THEN RAISE EXCEPTION 'finance_version_conflict'; END IF;
 IF p->>'operation'='cancel' THEN
  UPDATE finance_obligations SET status='cancelled',version=version+1 WHERE id=ident;
 ELSE
  amount:=(p->>'amountPaise')::bigint; expected:=(p->>'date')::date;
  IF amount<old.settled_paise OR (amount IS NULL AND old.settled_paise>0) THEN RAISE EXCEPTION 'finance_settlement_conflict'; END IF;
  IF old.settled_paise>0 AND (old.category<>p->>'category' OR old.allocation<>p->>'allocation') THEN RAISE EXCEPTION 'finance_link_fields'; END IF;
  UPDATE finance_obligations SET amount_paise=amount,expected_on=expected,counterparty=p->>'counterparty',category=p->>'category',allocation=p->>'allocation',certainty=p->>'certainty',version=version+1 WHERE id=ident;
 END IF;
 INSERT INTO finance_audit(actor_id,action,resource,before_data,after_data) VALUES(who,'obligation-'||(CASE WHEN p->>'operation'='cancel' THEN 'cancel' ELSE 'edit' END),ident,to_jsonb(old),p||jsonb_build_object('version',base+1));
 RETURN base+1;
END $$;

ALTER TABLE finance_recurrences ADD COLUMN version integer NOT NULL DEFAULT 1;
ALTER TABLE finance_recurrences ADD COLUMN enabled boolean NOT NULL DEFAULT true;
CREATE FUNCTION finance_recurrence_edit(who text, ident text, base integer, p jsonb) RETURNS integer LANGUAGE plpgsql AS $$
DECLARE old finance_recurrences;
BEGIN
 IF finance_access_role(who) IS NULL OR finance_access_role(who) NOT IN ('md','administration') THEN RAISE EXCEPTION 'finance_forbidden'; END IF;
 IF length(trim(coalesce(p->>'reason',''))) NOT BETWEEN 8 AND 2000 THEN RAISE EXCEPTION 'finance_reason_required'; END IF;
 SELECT * INTO old FROM finance_recurrences WHERE id=ident FOR UPDATE;
 IF NOT FOUND OR old.version<>base THEN RAISE EXCEPTION 'finance_version_conflict'; END IF;
 UPDATE finance_recurrences SET label=p->>'label',amount_paise=(p->>'amountPaise')::bigint,ends_on=(p->>'endsOn')::date,enabled=(p->>'enabled')::boolean,version=version+1 WHERE id=ident;
 INSERT INTO finance_audit(actor_id,action,resource,before_data,after_data) VALUES(who,'recurrence-edit',ident,to_jsonb(old),p);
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
 FROM finance_recurrences s
 CROSS JOIN LATERAL (SELECT least(until_on,coalesce(s.ends_on,until_on)) AS last_due,
   CASE WHEN s.cadence='annual' THEN 12 ELSE 1 END AS months) limits
 CROSS JOIN LATERAL generate_series(0,(
   (extract(year FROM limits.last_due)::int-extract(year FROM s.first_due)::int)*12
   +extract(month FROM limits.last_due)::int-extract(month FROM s.first_due)::int
  )/limits.months) n
 CROSS JOIN LATERAL (SELECT s.first_due+interval '1 month'*(n*limits.months) AS d) dates
 WHERE s.enabled AND s.first_due<=limits.last_due AND d<=limits.last_due
 ON CONFLICT(source_type,source_id) DO NOTHING;
 GET DIAGNOSTICS inserted=ROW_COUNT;
 INSERT INTO finance_audit(actor_id,action,resource,after_data) VALUES(who,'generate-recurrence','recurrences',jsonb_build_object('until',until_on,'inserted',inserted));
 RETURN inserted;
END $$;
-- Explicit privileges also cover installations without migrator default grants.
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='adivas_app') THEN
  GRANT SELECT,UPDATE ON finance_email_candidates TO adivas_app;
  REVOKE INSERT,DELETE,TRUNCATE ON finance_email_candidates FROM adivas_app;
  GRANT SELECT ON finance_email_sync TO adivas_app;
  REVOKE INSERT,UPDATE,DELETE,TRUNCATE ON finance_email_sync FROM adivas_app;
 END IF;
 IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='adivas_finance_mail') THEN
  GRANT SELECT,INSERT ON finance_email_candidates TO adivas_finance_mail;
  GRANT SELECT,INSERT,UPDATE ON finance_email_sync TO adivas_finance_mail;
 END IF;
END $$;
