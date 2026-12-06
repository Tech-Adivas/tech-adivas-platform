-- Student Enrolment, Fee Payment, Cancellation & Refund Policy: versioned policies, acknowledgement records, cancellation requests, missing-acknowledgement exceptions.
-- Nothing here changes existing invoices or payments. Enforcement stays off until POLICY_ENFORCE=on AND a policy is published.

ALTER TABLE batches ADD COLUMN first_session_at BIGINT;   -- exact start of the first session (ms); when empty the start of the batch's start day (Asia/Kolkata) is used and the request is flagged

CREATE TABLE policies (
  id text PRIMARY KEY,
  version integer NOT NULL UNIQUE,
  title text NOT NULL,
  body text NOT NULL,
  content_hash text NOT NULL,
  status text NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','pending_approval','approved','published','archived')),
  legal_review_note text NOT NULL DEFAULT '',
  effective_from bigint,
  created_by text NOT NULL REFERENCES students(id), created bigint NOT NULL,
  submitted_by text REFERENCES students(id), submitted_at bigint,
  approved_by text REFERENCES students(id), approved_at bigint,
  published_by text REFERENCES students(id), published_at bigint,
  archived_at bigint,
  CONSTRAINT approver_differs CHECK(approved_by IS NULL OR approved_by <> created_by),
  CONSTRAINT published_needs_approval CHECK(status NOT IN ('approved','published') OR (approved_by IS NOT NULL AND approved_at IS NOT NULL))
);

-- A published or archived policy's wording never changes; editing means a new version.
CREATE FUNCTION policies_freeze() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.status <> 'draft' THEN RAISE EXCEPTION 'A policy that was submitted cannot be deleted'; END IF;
    RETURN OLD;
  END IF;
  IF OLD.status IN ('pending_approval','approved','published','archived') AND (NEW.body <> OLD.body OR NEW.content_hash <> OLD.content_hash OR NEW.title <> OLD.title OR NEW.version <> OLD.version) THEN
    RAISE EXCEPTION 'The wording of a submitted policy cannot be changed: create a new version';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER policies_freeze_t BEFORE UPDATE OR DELETE ON policies FOR EACH ROW EXECUTE FUNCTION policies_freeze();

-- Which programmes a policy covers. No rows = every programme; programme rows win over the general policy when the policy is published.
CREATE TABLE policy_courses (policy_id text NOT NULL REFERENCES policies(id), course_id text NOT NULL REFERENCES courses(id), PRIMARY KEY(policy_id, course_id));

CREATE TABLE policy_acceptances (
  id text PRIMARY KEY,
  policy_id text NOT NULL REFERENCES policies(id),
  policy_version integer NOT NULL,
  content_hash text NOT NULL,
  snapshot text NOT NULL,
  statement text NOT NULL,
  student_id text REFERENCES students(id),
  application_id text REFERENCES applications(id),
  invoice_id text REFERENCES invoices(id),
  order_id text REFERENCES payment_orders(id),
  course_id text REFERENCES courses(id),
  batch_id text REFERENCES batches(id),
  accepted_by_name text NOT NULL,
  accepted_by_email text NOT NULL DEFAULT '',
  accepted_by_user text REFERENCES students(id),
  capacity text NOT NULL CHECK(capacity IN ('self','parent','guardian','employer','staff_on_behalf')),
  channel text NOT NULL CHECK(channel IN ('online_enrolment','student_portal','front_desk','phone_recorded')),
  recorded_by text REFERENCES students(id),
  accepted_at bigint NOT NULL,
  CONSTRAINT staff_capacity_needs_recorder CHECK(capacity <> 'staff_on_behalf' OR recorded_by IS NOT NULL)
);
CREATE INDEX acceptance_student ON policy_acceptances(student_id, course_id);
CREATE INDEX acceptance_invoice ON policy_acceptances(invoice_id);

-- Append-only, except that the learner, enrolment and invoice that did not exist yet when an online visitor accepted may be filled in once.
CREATE FUNCTION acceptances_append_only() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN RAISE EXCEPTION 'Acknowledgement records cannot be deleted'; END IF;
  IF (NEW.id, NEW.policy_id, NEW.policy_version, NEW.content_hash, NEW.snapshot, NEW.statement, NEW.accepted_by_name, NEW.accepted_by_email, NEW.capacity, NEW.channel, NEW.accepted_at, NEW.order_id, NEW.course_id, NEW.batch_id)
     IS DISTINCT FROM (OLD.id, OLD.policy_id, OLD.policy_version, OLD.content_hash, OLD.snapshot, OLD.statement, OLD.accepted_by_name, OLD.accepted_by_email, OLD.capacity, OLD.channel, OLD.accepted_at, OLD.order_id, OLD.course_id, OLD.batch_id)
     OR (OLD.student_id IS NOT NULL AND NEW.student_id IS DISTINCT FROM OLD.student_id)
     OR (OLD.application_id IS NOT NULL AND NEW.application_id IS DISTINCT FROM OLD.application_id)
     OR (OLD.invoice_id IS NOT NULL AND NEW.invoice_id IS DISTINCT FROM OLD.invoice_id) THEN
    RAISE EXCEPTION 'Acknowledgement records cannot be changed';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER acceptances_append_only_t BEFORE UPDATE OR DELETE ON policy_acceptances FOR EACH ROW EXECUTE FUNCTION acceptances_append_only();

-- A payment that arrived without an acknowledgement is kept and flagged for follow-up, never blocked.
CREATE TABLE policy_exceptions (
  id text PRIMARY KEY,
  kind text NOT NULL CHECK(kind IN ('payment_without_acknowledgement','existing_enrolment_without_acknowledgement')),
  invoice_id text REFERENCES invoices(id), student_id text REFERENCES students(id), course_id text REFERENCES courses(id),
  detail text NOT NULL DEFAULT '', created bigint NOT NULL,
  resolved_by text REFERENCES students(id), resolved_at bigint, resolution text NOT NULL DEFAULT ''
);
CREATE UNIQUE INDEX one_open_exception ON policy_exceptions(kind, invoice_id) WHERE resolved_at IS NULL;

CREATE TABLE cancellation_requests (
  id text PRIMARY KEY,
  kind text NOT NULL CHECK(kind IN ('cancellation','withdrawal','batch_transfer','cancelled_by_adivas')),
  student_id text NOT NULL REFERENCES students(id),
  invoice_id text NOT NULL REFERENCES invoices(id),
  course_id text NOT NULL REFERENCES courses(id),
  batch_id text REFERENCES batches(id),
  target_batch_id text REFERENCES batches(id),
  policy_id text REFERENCES policies(id),
  policy_version integer,
  commencement_at bigint,
  commencement_basis text NOT NULL DEFAULT 'unknown' CHECK(commencement_basis IN ('first_session','start_day','unknown')),
  submitted_at bigint NOT NULL,
  hours_before numeric,
  within_48h_notice boolean,                      -- true = at least 48 hours before commencement (voluntary full refund applies); null = could not be computed, a person decides
  reason text NOT NULL,
  status text NOT NULL DEFAULT 'submitted' CHECK(status IN ('submitted','under_review','info_required','approved','partially_approved','rejected','refund_initiated','refund_completed','closed')),
  approved_amount bigint CHECK(approved_amount IS NULL OR approved_amount >= 0),
  reviewer text REFERENCES students(id), decision_reason text NOT NULL DEFAULT '', decided_at bigint,
  refund_request_id text, refund_reference text NOT NULL DEFAULT '',
  created_by text NOT NULL REFERENCES students(id), updated bigint NOT NULL
);
CREATE INDEX cancellation_status ON cancellation_requests(status, submitted_at);
CREATE UNIQUE INDEX one_open_request_per_invoice ON cancellation_requests(invoice_id, kind) WHERE status NOT IN ('rejected','closed','refund_completed');

CREATE TABLE cancellation_messages (
  id text PRIMARY KEY, request_id text NOT NULL REFERENCES cancellation_requests(id), author text NOT NULL REFERENCES students(id),
  visible_to_student boolean NOT NULL DEFAULT true, body text NOT NULL, created bigint NOT NULL
);
CREATE INDEX cancellation_messages_request ON cancellation_messages(request_id, created);
