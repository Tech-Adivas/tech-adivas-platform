# Syllabus primary sources (accessed 2026-10-18)

| Topic | Source | URL | Accessed | Supports recommendation | Status |
|---|---|---|---|---|---|
| 1 PL-300 | MS Learn, Study guide for Exam PL-300 (skills measured as of 20 Apr 2026) | https://learn.microsoft.com/en-us/credentials/certifications/resources/study-guides/pl-300 | 2026-10-18 | Weight modules as Prepare 25-30%, Model 25-30%, Visualize/Analyze 25-30%, Manage/Secure 15-20%. Include DirectLake/DirectQuery/Import, star schema (fact/dim), CALCULATE, time intelligence, calculation groups, visual calculations, Copilot report features, RLS, sensitivity labels, accessible report design | VERIFIED |
| 2 Power Query | MS Learn, What Is Power Query? (updated 2026-09-30) | https://learn.microsoft.com/en-us/power-query/power-query-what-is-power-query | 2026-10-18 | Teach PQ as a repeatable, refreshable ETL engine (in Excel Windows/Mac and Power BI); merge/append/group/pivot/unpivot; M language via Advanced Editor | VERIFIED |
| 3 SQL windows | PostgreSQL 18 docs, 3.5 Window Functions | https://www.postgresql.org/docs/current/tutorial-window.html | 2026-10-18 | OVER / PARTITION BY computes across related rows without collapsing them | VERIFIED |
| 3 SQL CTEs | PostgreSQL 18 docs, 7.8 WITH Queries | https://www.postgresql.org/docs/current/queries-with.html | 2026-10-18 | CTEs for readability; WITH RECURSIVE for hierarchies, SEARCH/CYCLE clauses, MATERIALIZED hint | VERIFIED |
| 4 Python | The Python Tutorial (3.15.0 docs) | https://docs.python.org/3/tutorial/index.html | 2026-10-18 | Use the official tutorial as the core path. It includes match statements and exception notes | VERIFIED |
| 4 pandas | pandas 3.0.6 Getting started | https://pandas.pydata.org/docs/getting_started/index.html | 2026-10-18 | 10 intro topics: read/write, subset, plot, new columns, stats, reshape, combine, time series, text. Note pandas 3.x is current | VERIFIED |
| 5 OWASP Top 10 | OWASP Top 10:2025 | https://top10.owasp.org/ (redirects to /2025/en/) | 2026-10-18 | Cite the 2025 edition, not 2021. Category list not read on the landing page | VERIFIED (edition); categories UNVERIFIED |
| 5 OWASP LLM | OWASP Top 10 for LLM and Gen AI Apps 2025 | https://genai.owasp.org/llm-top-10/ | 2026-10-18 | LLM01 Prompt Injection, LLM05 Improper Output Handling (renamed from "Insecure"), LLM06 Excessive Agency, LLM07 System Prompt Leakage, LLM08 Vector/Embedding Weaknesses, LLM10 Unbounded Consumption | VERIFIED |
| 6 NIST AI RMF | NIST AI Risk Management Framework page | https://www.nist.gov/itl/ai-risk-management-framework | 2026-10-18 | AI RMF 1.0 (26 Jan 2023); GenAI Profile NIST AI 600-1 (26 Jul 2024). Page says AI RMF is being revised (time-sensitive). Govern/Map/Measure/Manage appear only in image alt text | VERIFIED (dates) |
| 7 Tool use | Anthropic, Tool use with Claude | https://platform.claude.com/docs/en/agents-and-tools/tool-use/overview | 2026-10-18 | Teach the tool_use/tool_result loop and client vs server tools. `strict: true` guarantees schema-conformant tool calls (structured outputs) | VERIFIED |
| 7 RAG/evals | Provider docs on RAG and evaluations | not fetched | - | - | UNVERIFIED |
| 8 WCAG | W3C WCAG 2.2 | https://www.w3.org/TR/WCAG22/ | 2026-10-18 | W3C Recommendation, 12 Dec 2024 (errata exist). Use as the accessibility target | VERIFIED |
| 9 Git | Pro Git 2nd ed. (git-scm book) | https://git-scm.com/book/en/v2 | 2026-10-18 | Core path: chapters 1-3 (basics, branching, rebasing) plus chapter 6 (GitHub) | VERIFIED |
| 10 GST e-invoice | NIC e-Invoice portal | https://einvoice1.gst.gov.in/ | 2026-10-18 | 6-digit HSN is mandatory where AATO is above Rs 5 crore (Notif. 78/2020). The date for blocking 4-digit HSN is "to be intimated" (time-sensitive) | VERIFIED |
| 10 GST 30-day rule / thresholds / CBIC | CBIC or GST portal notices | not verified | - | e-invoice applicability threshold and 30-day reporting limit | UNVERIFIED |
| 10 TallyPrime | Tally help, GST section | https://help.tallysolutions.com/tally-prime/gst/ | 2026-10-18 | Banner says TallyPrime 7.2 is live (e-invoicing sessions, GSTR-9 export, TDS/TCS). Teach on the current release. GSTR-1/3B details not on this page | VERIFIED (release); features UNVERIFIED |
| 11 Rules of ML | Google, Rules of ML | https://developers.google.com/machine-learning/guides/rules-of-ml | 2026-10-18 | Rule #1: launch without ML first (heuristics). Rule #37: measure training/serving skew | VERIFIED |
| 11 Leakage | scikit-learn 1.9.1, Common pitfalls | https://scikit-learn.org/stable/common_pitfalls.html | 2026-10-18 | Split before preprocessing; never fit on test data; use Pipeline. Leaky selection gave 0.76 vs a true 0.5 | VERIFIED |
| 11 GCP MLOps | Google Cloud MLOps architecture | not fetched | - | - | UNVERIFIED |
| 12 Gemini kids | Google Help, Gemini Apps and supervised accounts | https://support.google.com/gemini/answer/16109150 | 2026-10-18 | Under 13 (age varies by country): parent enables access through Family Link. Not available for supervised accounts in EEA/CH/UK | VERIFIED via search summary only |
| 12 OpenAI age | OpenAI Terms of Use | https://openai.com/policies/terms-of-use/ | 2026-10-18 | Commonly stated as 13+, with parent/guardian permission under 18. Page returned 403 | UNVERIFIED |
| 13 PBI accessibility | MS Learn, Overview of accessibility in Power BI | https://learn.microsoft.com/en-us/power-bi/create-reports/desktop-accessibility-overview | 2026-10-18 | Design for keyboard and screen-reader users, high contrast. Power BI commits to WCAG 2.1 and EN 301 549 (not 2.2) | VERIFIED |

## Marketing claims not verified
1. "PL-300 is free / certification is lifetime": the page says certs expire annually (renewal is free). Exam fees were not checked.
2. "Industry-standard e-invoice for all businesses above Rs X crore / 30-day limit": the threshold and the deadline were not confirmed on an official page.
3. "ChatGPT is safe for kids / allowed from 13": the OpenAI terms could not be fetched (403).
4. "Power BI is WCAG 2.2 compliant": the docs state WCAG 2.1 only.
5. "OWASP Top 10 2025 categories X/Y": the landing page did not list them, so verify on /2025/en/ before citing.
