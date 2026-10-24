# Media and live sessions: discovery, sizing and cost estimate (2026-10-24)

Prices are from the Google Cloud Billing Catalog (queried 2026-10-24, USD): Transcoder API SD 0.015, HD 0.03, UHD 0.06 per output minute; Cloud Storage Standard (Delhi) 0.023 per GiB-month; Cloud CDN data transfer to Asia 0.09 per GiB (first 10 TiB). INR figures use Rs 85 per USD as a planning rate. Everything else (hours, bitrates, viewing) is an ASSUMPTION to be replaced with real numbers after the pilot.

## Assumptions
- A recorded video hour replaces about 60 percent of a course's theory hours (labs, checkpoints and discussion stay live or hands-on). Courses without a recorded theory split use 40 percent of guided hours as theory (the same ratio the larger courses already have).
- Production effort: about 5 hours of preparation, recording and editing per finished video hour (slides plus screen capture). To be validated in the pilot.
- Storage per video hour: master about 1.8 GB (1080p) plus adaptive renditions 360p/720p/1080p about 3.0 GB = about 4.8 GB.
- Transcoding: three renditions at 0.075 USD per source minute (SD+HD+HD) = about 4.50 USD per video hour, one time. A self-run ffmpeg job on Cloud Run would be cheaper; decide after the pilot.
- Delivery: about 0.7 GB per viewing hour (mix of 480p/720p) through Cloud CDN at 0.09 USD per GB.

## Hours per course (recorded video, approximate)
| Course | Weeks | Modules | Guided h | Theory h | Video h | Wave |
|---|---|---|---|---|---|---|
| generative-ai | 8 | 6 | 96 | 38.4 | 23 | 1 |
| ai-productivity | 8 | 4 | 48 | 19.2 | 11.5 | 1 |
| ai-workflow-automation | 8 | 4 | 48 | 19.2 | 11.5 | 1 |
| ai-machine-learning | 20 | 6 | 240 | 96 | 57.6 | 2 |
| rag-quality-evaluation | 8 | 4 | 64 | 25.6 | 15.4 | 3 |
| ai-security-reliability | 8 | 4 | 64 | 25.6 | 15.4 | 3 |
| ai-agents-builder | 10 | 5 | 80 | 32 | 19.2 | 3 |
| ai-business-data-analysis | 8 | 4 | 64 | 25.6 | 15.4 | later |
| ai-for-managers | 6 | 3 | 30 | 12 | 7.2 | later |
| ai-for-finance | 8 | 4 | 40 | 16 | 9.6 | later |
| ai-for-sales-marketing | 8 | 4 | 40 | 16 | 9.6 | later |
| ai-for-hr | 8 | 4 | 40 | 16 | 9.6 | later |
| ai-for-teachers | 8 | 4 | 40 | 16 | 9.6 | later |
| ai-content-design | 8 | 4 | 48 | 19.2 | 11.5 | later |
| ai-explorers-kids | 8 | 4 | 32 | 12.8 | 7.7 | later |
| ai-creative-coding-teens | 12 | 6 | 48 | 19.2 | 11.5 | later |
| data-science | 24 | 6 | 312 | 124.8 | 74.9 | later |
| python-full-stack-genai | 24 | 6 | 312 | 124.8 | 74.9 | later |
| java-full-stack-ai | 24 | 6 | 312 | 124.8 | 74.9 | later |
| mern-full-stack | 20 | 6 | 264 | 105.6 | 63.4 | later |
| frontend-development-with-ai | 12 | 6 | 144 | 57.6 | 34.6 | later |
| cloud-devops | 24 | 6 | 288 | 115.2 | 69.1 | later |
| data-analytics-power-bi | 12 | 9 | 90 | 36 | 21.6 | later |
| digital-marketing | 12 | 5 | 96 | 38.4 | 23 | later |
| **All 24 courses** | | | | | **682** | |

Per module the typical size is 3 to 8 video hours for the large courses (about 12 to 25 videos of 10 to 25 minutes) and 2 to 4 hours for the short courses.

## Six-month plan (AI courses first, as decided)
Wave 1 (months 1-2): Generative AI, AI Productivity, AI Workflow Automation. Wave 2 (months 3-4): AI and Machine Learning. Wave 3 (months 5-6): RAG Quality, AI Security, AI Agents. Total about 154 video hours.

| Item | Six-month scope (154 h) | Full catalogue (682 h) |
|---|---|---|
| Storage (about 4.8 GB per hour) | 737 GB = about 0.7 TB | 3272 GB = about 3.3 TB |
| Storage cost per month (0.023/GiB) | about USD 17 (Rs 1,441) | about USD 75 (Rs 6,397) |
| Transcoding one time, 3 renditions | about USD 691 (Rs 58,752) | about USD 3,068 (Rs 2,60,750) |
| Transcoding one time, 2 renditions | about USD 415 (Rs 35,251) | about USD 1,841 (Rs 1,56,450) |
| Production effort at 5 h per video hour | about 768 person-hours | about 3,408 person-hours |

## Delivery cost per month (depends on viewing)
| Active learners | Viewing hours per learner per week | Hours per month | Data (0.7 GB/h) | Cloud CDN cost per month |
|---|---|---|---|---|
| 50 | 4 | 860 | 602 GB | USD 54 (Rs 4,605) |
| 100 | 6 | 2,580 | 1,806 GB | USD 163 (Rs 13,816) |
| 300 | 6 | 7,740 | 5,418 GB | USD 488 (Rs 41,448) |
| 1000 | 6 | 25,800 | 18,060 GB | USD 1,625 (Rs 1,38,159) |

Delivery, not storage, is the main running cost. It scales with viewing, so a monthly budget alert is the right control.

## S3 or Google Cloud Storage: recommendation
Use Google Cloud Storage. The app, database, jobs, secrets and identity are already on Google Cloud; Transcoder API and Cloud CDN work directly with the bucket; access uses the service account with no long-lived keys. S3 would add an AWS account, access keys, cross-cloud transfer cost and a second security surface, with no benefit at this scale. Choose S3 only if a corporate customer contractually requires AWS storage.

## Proposed monthly budget ceilings (confirm)
- Pilot (months 1-2, up to about 100 learners): Rs 15,000 per month for storage, delivery and live combined; alerts at 50, 80 and 100 percent.
- Growth (months 3-6): Rs 40,000 per month with the same alerts.
- One-time transcoding is budgeted separately from the monthly ceiling (see the table).
