-- Questions built on the same numerical case share a case group. An attempt draws at most one question from each group, so answering one
-- question never gives away or depends on another from the same case. Empty means "not part of a group".
ALTER TABLE "questions" ADD COLUMN "case_group" text NOT NULL DEFAULT '';
