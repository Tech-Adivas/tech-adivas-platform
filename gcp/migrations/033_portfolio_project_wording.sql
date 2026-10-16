-- The institute calls the final assessed piece a portfolio project, not a capstone. Text only; only rows that still hold the old wording change.
UPDATE courses SET summary = replace(replace(summary, 'a capstone project', 'a portfolio project'), 'a reproducible capstone', 'a reproducible portfolio project') WHERE summary LIKE '%capstone%';
