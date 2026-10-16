# Local testing: demo accounts for every login

Everything here is for your own computer only. The demo accounts do not exist on the live site, and the seed script refuses to run against anything that is not `localhost`.

## One command

```bash
cd ~/dev/adivas-lms
npm run demo
```

This starts a throw-away database and the site on `http://localhost:3112`, creates one account for every role plus sample data (a batch with classes and attendance, an assignment with a reviewed and a waiting submission, an admissions lead, a fee proposal waiting for approval, an employer and a published opening, a parent linked to a learner), writes the logins to **`.local/test-credentials.md`** (git-ignored) and keeps running until you press Ctrl-C. Everything is deleted when it stops; run it again for a fresh copy (new passwords each time).

Every demo account uses the same fixed password, `adivas@123`, and each staff account has a fixed authenticator secret, so logins and authenticator entries stay the same every time you restart the demo. This applies only to the local test database; the script refuses to change anything else. To use another password: `DEMO_PASSWORD='YourOwn-Password-1' npm run demo`. Never use these accounts or this password on the live site.

## Sign in

All roles use **http://localhost:3112/learn**. Staff roles (administrators, academic head, finance) also ask for a 6-digit authenticator code. Get the current code with:

```bash
npm run totp -- super@adivas.test
```

## Accounts (passwords are in `.local/test-credentials.md`)

| Role | Email | What to look at |
|---|---|---|
| Legacy administrator | `owner@adivas.test` | `/admin` overview, accounts |
| Super administrator | `super@adivas.test` | everything |
| Institute administrator | `institute@adivas.test` | admin pages, fees approval |
| Academic head | `academic@adivas.test` | content studio, question bank, placements |
| Finance administrator | `finance@adivas.test` | `/admin/fees` |
| Counsellor | `counsellor@adivas.test` | `/admin/leads` (one assigned lead) |
| Trainer | `trainer@adivas.test` | `/trainer`, review queue |
| Learner (college) | `learner@adivas.test` | dashboard, assignments, passport |
| Second learner | `learner2@adivas.test` | a submission waiting for review |
| School-level learner | `school@adivas.test` | school audience (AI features stay off for this audience) |
| Parent | `parent@adivas.test` | linked to the first learner |

The public websites need no login: corporate site `/`, `/services`, `/contact`; school `/school`.

## Not covered locally

The AI tutor and mock interview show their "switched off" state (no AI key is configured), and emails are written to the server log instead of being sent.
