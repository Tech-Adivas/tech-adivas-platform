-- List work is bounded per page; there is no cap on people or financial records.
CREATE INDEX finance_register_category_name ON finance_obligations(category,counterparty,id);
CREATE INDEX finance_register_name ON finance_obligations(counterparty,id);
CREATE INDEX finance_recurrence_page ON finance_recurrences(first_due,id);

-- Expand only the dates that can fall within the requested period. Keep dates
-- anchored to first_due (including month ends), stable IDs and retry safety.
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
 WHERE s.first_due<=limits.last_due AND d<=limits.last_due
 ON CONFLICT(source_type,source_id) DO NOTHING;
 GET DIAGNOSTICS inserted=ROW_COUNT;
 INSERT INTO finance_audit(actor_id,action,resource,after_data) VALUES(who,'generate-recurrence','recurrences',jsonb_build_object('until',until_on,'inserted',inserted));
 RETURN inserted;
END $$;
