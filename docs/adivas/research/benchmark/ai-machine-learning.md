# Benchmark: AI & Machine Learning (ADV26-048)

- Date: 2026-10-14
- Programme under review: `ai-machine-learning`, published as 240 hours over 20 weeks, 12 hours a week, Advanced.
- Method: the brief, the existing overlay and `STYLE.md` were read first, and the sibling benchmark `data-science.md` was used as the format example. Pages were then fetched with a text-only fetcher (WebFetch) and a search tool. No browser was used, so pages that load their content with JavaScript came back empty (NPTEL pages did).
- Limits: reference use only. Facts are paraphrased; no syllabus text, branding or marketing copy is reproduced, and fees are deliberately left out. Only what a page stated is recorded; everything else is "not stated". Totals marked "summed" are my own sums of per-course figures on the page. MOOC hours are learner-effort estimates for self-paced study; ADIVAS hours are scheduled, trainer-led hours with labs, so the two are not like-for-like.
- Distinct from the sibling: `data-science` (312 h, 24 weeks) covers SQL, visualisation, probability depth and business framing. This programme is the model-building and evaluation core, so comparisons below stay on machine learning.

## 1. Reference programmes (pages actually opened)

| # | Provider and programme | URL opened | Duration | Hours per week | Total hours | Level | Main topics | Assessment / project |
|---|---|---|---|---|---|---|---|---|
| R1 | DeepLearning.AI and Stanford Online on Coursera: Machine Learning Specialization | https://www.coursera.org/specializations/machine-learning-introduction | Page says 2 months at 10 h a week; its FAQ says about 10 weeks at 5 h a week (the two disagree) | 10 (or 5, see duration) | 95 (summed: 33 + 34 + 28) | Beginner (basic coding and school maths) | Linear and logistic regression, feature engineering, evaluation, neural networks, decision trees, random forests and boosted trees, clustering, anomaly detection, recommenders, deep reinforcement learning | Graded programming assignments and ungraded notebooks; no single capstone stated |
| R2 | IBM on Coursera: Machine Learning Professional Certificate | https://www.coursera.org/professional-certificates/ibm-machine-learning | About 3 months (page) | 10 | Page FAQ says 42 to 60, which conflicts with per-course figures that sum to 132 | Intermediate | Data gathering and feature work, regression with Ridge/Lasso/Elastic Net, classification with trees and ensembles, class imbalance, clustering and dimension reduction, deep learning and reinforcement learning, recommender capstone | Labs and a project in each course; capstone with presentation and peer review |
| R3 | Google: Machine Learning Crash Course | https://developers.google.com/machine-learning/crash-course | not stated | not stated | not stated | Not stated (introductory, for newcomers) | Linear and logistic regression, classification metrics and thresholds, numerical and categorical data, generalisation, neural networks, embeddings, large language models (marked new), production ML systems, AutoML (marked new), fairness | Practice exercises; no formal assessment described |
| R4 | Coursera (Stanford and DeepLearning.AI): Supervised Machine Learning course, the first course of R1 | https://www.coursera.org/learn/machine-learning | About 3 weeks | 10 | not stated (R1 lists 33 for its first course) | Beginner | Regression, classification, cost and gradient descent, vectorisation, scaling, polynomial features, overfitting and regularisation, NumPy and scikit-learn | not stated |
| R5 | IIT Madras (NPTEL): Introduction to Machine Learning | https://nptel.ac.in/courses/106106139 (opened; page body did not load, only title and instructor) | 12 weeks plus a recap week 0, from a search summary, not NPTEL's own page | not stated | not stated | Aimed at senior UG and PG learners; wants programming and helpful probability and linear algebra (search summary) | Per the search summary: decision theory and bias-variance, linear regression and shrinkage, linear classification, perceptron and SVM, evaluation measures, ensembles and boosting, naive Bayes, graphical models, clustering, Gaussian mixtures, learning theory, introduction to reinforcement learning | not stated on the opened page. The NPTEL syllabus PDF was fetched but was binary and unreadable. Treat all R5 content as second-hand |

Not used as a reference: the Microsoft Azure AI Engineer Associate page (https://learn.microsoft.com/en-us/credentials/certifications/azure-ai-engineer/, opened) says that certification and its renewal assessment are retired, and its last assessed areas were generative AI, agentic solutions, vision, language and knowledge mining on Azure. It is a vendor product path, not a machine-learning core curriculum.

## 2. Standards and market

### Official skill standards (National Qualifications Register, India; all opened 2026-10-14)
- AI-Machine Learning Developer, IT-ITeS, owner Additional Skill Acquisition Programme (ASAP), Government of Kerala. https://www.nqr.gov.in/qualifications/14558 . NSQF Level 5. Notional hours 540 (110 theory, 220 practical, 30 employability, 180 on-the-job training). Modules: Python for scientific use (90 h), core machine-learning concepts (90 h), Bayesian methods and text mining (30 h), deep learning through prompt engineering (90 h), AI in the cloud covering deployment, ethics and intelligent agents (30 h), on-the-job training (180 h), employability (30 h). Page shows content updated 9 October 2026 and valid until 7 October 2028.
- Artificial Intelligence/Machine Learning Innovative Analyst, IT-ITeS, owner IIT Guwahati. https://www.nqr.gov.in/qualifications/13859 . NSQF Level 5. Notional hours 510 (220 theory, 170 practical, 60 employability, 60 on-the-job training). Modules: data science with Python (60 h), SQL and Tableau (60 h), AI/ML (150 h), advanced NLP with deep learning and reinforcement learning (180 h), employability (60 h). Approved 8 May 2025, valid until 8 May 2028.
- AI Development Associate, owner NIELIT. https://www.nqr.gov.in/qualifications/3727 . NSQF Level 4. Notional hours 570 (120 theory, 150 practical, 60 employability, 240 project or on-the-job). The page lists validity until 31 January 2026 while showing content updated 9 October 2026, so its status needs confirming; not used for recommendations.
- Reading: the Level 5 standards each total 510 to 540 notional hours, but 60 to 180 of those are on-the-job and 30 to 60 are employability. Taught technical hours excluding both are about 330 (AI-ML Developer: 540 minus 180 minus 30) and about 390 (Innovative Analyst: 510 minus 60 minus 60), and those include Python, SQL or cloud and deep learning. ADIVAS at 240 hours is a focused core, not a full job-role qualification. The standards do not assign hours to ADIVAS's evaluation or leakage topics; they list "core ML concepts", "deep learning" and "AI in the cloud: deployment, ethics".

### Skills-demand source
- No dated demand figure from a reputable body was verified. The World Economic Forum Future of Jobs Report pages and press release returned HTTP 403 to the fetcher. The Stanford AI Index 2026 page (https://hai.stanford.edu/ai-index/2026-ai-index-report, opened) has no job-postings or employer-demand figure; it does say about 4 in 5 university students use generative AI, which is a usage point, not a demand point. No number is quoted as demand.

## 3. Comparison

### 3a. Hours and pace

| Programme | Total hours | Calendar duration | Hours per week |
|---|---|---|---|
| ADIVAS AI & Machine Learning | 240 (scheduled, trainer-led) | 20 weeks (about 4.6 months) | 12 |
| R1 ML Specialization | 95 (summed) | 2 months or about 10 weeks (page conflicts) | 10 or 5 |
| R2 IBM ML Professional Certificate | 132 (summed; page FAQ says 42 to 60) | about 3 months | 10 |
| R3 Google ML Crash Course | not stated | not stated | not stated |
| R4 Supervised ML course | not stated | about 3 weeks | 10 |
| R5 NPTEL Intro to ML | not stated | 12 weeks plus recap (second-hand) | not stated |
| NQR AI-ML Developer | 540 notional, 180 of it on-the-job | not stated | not stated |
| NQR AI/ML Innovative Analyst | 510 notional, 60 of it on-the-job | not stated | not stated |

Reading: 240 scheduled hours is about 1.8 to 2.5 times the summed MOOC effort (95, 132) and about 45 percent of the Level 5 notional totals. That gap is expected: the trainer-led format adds labs, reviews and vivas, and the standards include Python, cloud and on-the-job time that this course either teaches elsewhere or does not claim. 12 hours a week is slightly above the MOOC 10 and well within what a working learner can sustain.

### 3b. Topics and assessment

| Area | ADIVAS (before this review) | R1 | R2 | R3 | R5 | NQR AI-ML Developer |
|---|---|---|---|---|---|---|
| Data cleaning, encoding, scaling | Strong | Light | Yes | Yes (numerical and categorical) | Not itemised | Python module |
| Statistics, sampling, bootstrap | Strong | Light | Not itemised | Not itemised | Recap week | Bayesian module (30 h) |
| Linear and logistic regression | Yes | Yes | Yes | Yes | Yes | Core ML |
| Gradient descent and loss | Missing | Yes | Not itemised | Yes | Via optimisation recap | Not itemised |
| Regularisation | Yes (Ridge, Lasso) | Yes | Yes (plus Elastic Net) | Not itemised | Shrinkage | Not itemised |
| Trees, forests, boosting | Yes | Yes | Yes | Not itemised | Yes | Core ML |
| Leakage, pipelines, cross-validation | Strong | Light | Light | Generalisation | Not itemised | Not itemised |
| Metrics, thresholds, imbalance | Strong | Some | Yes (over/under sampling) | Yes | Evaluation measures | Not itemised |
| Probability calibration | Missing | Not itemised | Not itemised | Not itemised | Not itemised | Not itemised |
| Clustering, PCA | Yes | Yes | Yes | Not itemised | Yes | Not itemised |
| Anomaly detection | Missing | Yes | Not itemised | Not itemised | Not itemised | Not itemised |
| Neural networks, deep learning | Missing | Yes | Yes | Yes | Perceptron | Yes (90 h incl. prompting) |
| Text features and text mining | Only "text length" | Not itemised | Not itemised | Embeddings | Not itemised | Yes (30 h) |
| Large language models, generative AI | Missing (a checked assistant only) | No | No | Yes (intro unit) | No | Prompt engineering |
| Recommenders, reinforcement learning | Missing | Yes | Yes | No | RL intro | Not itemised |
| Explainability | Strong | Not itemised | Not itemised | Not itemised | Not itemised | Ethics (in cloud module) |
| Fairness, privacy, model cards | Strong | Not itemised | Not itemised | Yes (fairness) | Not itemised | Ethics |
| Saving a model, serving, production | Missing in plan (sibling covers a local API) | Not itemised | Not itemised | Yes (production ML) | Not itemised | Deployment |
| Assessment | Weekly checkpoints, vivas, six labs, capstone 30% | Graded assignments | Labs, capstone, peer review | Exercises | not stated | not itemised |

Strengths to keep: leakage-safe evaluation, metric choice by cost, error analysis, explainability, fairness and a reproducible capstone with a viva. The references mostly treat these lightly, so this is the programme's distinctive depth.

Missing or thin for 2026 and the near future:
1. Neural network basics (three of five references and the NQR developer standard include them). Not a full deep learning course.
2. Awareness of large language models and where they differ from tabular models (the Google crash course now has an introduction; the NQR developer standard has prompt engineering). The sibling Generative AI course (96 h) is the place for depth.
3. Gradient descent and the idea of a loss function (R1, R3, R4).
4. Probability calibration and checking that predicted probabilities mean what they say (a natural extension of the existing threshold work).
5. Anomaly detection (R1), text-to-number features, and saving and reloading a trained pipeline with a short prediction function (production, R3 and NQR cloud module).
6. Not recommended to add: reinforcement learning, recommenders, graphical models, SVM theory. They suit a longer or follow-on course.

Possibly outdated: nothing taught is obsolete. The unusual gap is that a 2026 machine-learning learner will meet neural networks and language models in the first week of any job or news item, and the plan says nothing about them.

## 4. Recommendation

1. Total hours: keep 240. The reference MOOCs are shorter, the full job-role standards are longer only because they add on-the-job time, Python, SQL and cloud. Lengthening is not needed; additions can fit by tightening repeated practice (hours-neutral).
2. Standard-pace calendar: 20 weeks at 12 hours a week is reasonable and matches or beats comparable pacing (R2 about 3 months at 10 h; R1 2 months). Weeks 10, 12 and 13 are the heavy ones to watch.
3. Pace options (arithmetic only, the institute decides): standard 12 h a week = 20 weeks; intensive about 24 h a week = 10 weeks (suited to a college break or a full-time batch; the leakage and capstone weeks need rest days, so 10 weeks is a floor); weekend about 8 h a week (two days of 4 hours) = 30 weeks, or 12 h a week (two 6-hour days) = 20 weeks.
4. Topics: add inside the existing hours: gradient descent (week 8), a small neural network as a comparison model plus calibration (week 12), text features (week 14), anomaly detection (week 15), language-model awareness (week 17), saving a pipeline with a tested prediction function (week 20). Move: nothing between modules. Drop or shorten: some repeated charting and manual calculation practice. Do not add: reinforcement learning, recommenders, SVM theory.
5. Confidence: medium. Provider hours are conflicting or stated only as learner effort, the NPTEL page did not load, and no demand statistic could be verified. The direction (keep 240, 20 weeks, add neural network and language-model awareness) is consistent across sources; the exact hour figures are not.

## 5. Unverified

- NPTEL course duration, weekly syllabus and assessment: second-hand from a search summary; the course page and PDF did not load.
- R1 and R2 hour totals: pages contradict themselves (R1 duration, R2 FAQ hours).
- Whether the Google ML Crash Course has a stated duration or level: not on the opened page.
- Skills demand: no dated, reputable figure verified; WEF pages blocked.
- NQR entry-requirement tables were garbled; they are not used. The NIELIT AI Development Associate qualification may be past its stated validity.
- Whether any competitor has a leakage-first teaching order: the pages do not itemise it, so "distinctive" is a reading of what was not stated, not a proven absence.
