# Security Policy

## Scope

This policy covers the Tech Adivas platform in this repository: the ADIVAS School learning site and portal (learners, trainers, parents, staff and admins), the TCPS certificate and verification pages, the business and finance workspaces, and the sign-in, roles and audit code they share.

Learner, parent and staff records are personal data, so we treat anything that could expose or alter them as high priority.

## Supported Versions

Only the version currently deployed from the `master` branch receives security fixes. Older releases are not supported; please check that a problem still exists on `master` before reporting it.

| Version | Supported |
| ------- | --------- |
| Current release on `master` | Yes |
| Earlier releases | No |

## Reporting a Vulnerability

Please do not report security issues in public GitHub issues, pull requests or discussions.

Send a report by email to **contact@techadivas.com** with the subject line `Security report`. Include:

- A description of the problem and its impact
- Steps to reproduce it, or a proof of concept
- The page, endpoint or file involved
- The account role you tested with (for example learner, trainer or admin), if relevant
- Your name or handle, if you would like credit

Please test only against your own accounts and test data. Do not access, change or delete other people's records, do not degrade service for others, and stop and contact us as soon as you reach personal data you did not create.

## What to Expect

- We aim to acknowledge your report within three business days.
- We will confirm whether we can reproduce the issue and keep you informed of progress.
- We will fix confirmed issues on `master` as soon as practical, and we will tell you when the fix is live.
- We ask that you keep the details private until a fix is deployed. We are glad to agree a date for public disclosure with you.

## Out of Scope

- Denial-of-service testing, load testing or automated scanning that affects other users
- Social engineering of staff, learners or parents
- Problems in third-party services we use, such as payment providers or hosting platforms; report those to the provider
- Missing security headers or best-practice suggestions without a demonstrated impact
