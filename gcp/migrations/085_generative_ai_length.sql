-- Applied Generative AI with Python becomes 10 weeks and 120 guided hours (was 8 weeks and 96 hours). Additive and idempotent. Enrolments, progress and fees are untouched:
-- the fee changes only through the fee approval workflow (a proposal approved by someone other than its proposer), never from a migration.
UPDATE "courses" SET "weeks" = 10, "duration" = '2.5 months · 120 training hrs' WHERE "id" = 'generative-ai' AND "weeks" = 8;
