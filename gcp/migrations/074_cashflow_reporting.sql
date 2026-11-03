-- Report declarations do not change tax amounts or financial entries.
CREATE TABLE finance_reporting_settings (
 id text PRIMARY KEY CHECK(id='company'),
 tax_basis text NOT NULL CHECK(tax_basis IN ('unconfirmed','included','excluded','mixed')),
 note text NOT NULL CHECK(length(note) BETWEEN 8 AND 2000),
 checked_by text NOT NULL REFERENCES students(id),checked_at timestamptz NOT NULL DEFAULT now()
);
CREATE FUNCTION finance_reporting_update(who text, basis text, explanation text) RETURNS void LANGUAGE plpgsql AS $$
DECLARE old_row finance_reporting_settings;
BEGIN
 IF finance_access_role(who) IS DISTINCT FROM 'md' THEN RAISE EXCEPTION 'finance_forbidden'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('finance-report-settings',7104));
 SELECT * INTO old_row FROM finance_reporting_settings WHERE id='company';
 INSERT INTO finance_reporting_settings(id,tax_basis,note,checked_by) VALUES('company',basis,explanation,who)
 ON CONFLICT(id) DO UPDATE SET tax_basis=excluded.tax_basis,note=excluded.note,checked_by=excluded.checked_by,checked_at=now();
 INSERT INTO finance_audit(actor_id,action,resource,before_data,after_data)
 VALUES(who,'report-settings','company',to_jsonb(old_row),jsonb_build_object('taxBasis',basis,'note',explanation));
END $$;
