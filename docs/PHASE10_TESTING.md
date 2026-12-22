# Phase 10 testing

All tests use fictional data. Run SQL tests only on a **disposable** database (they create fixtures).
Results below are from the sandbox run on 22 Dec 2026 (PostgreSQL 16, Node, headless Chromium). They were **not** run against a real Supabase project.

## Commands
```
npm install
npm run typecheck
npm run lint
npm run test:voting                 # unit tests
npm run build
# SQL (disposable DB with all migrations applied, including 202612230001_phase10_publication.sql):
psql -d <db> -f supabase/tests/phase10_local_sql_tests.sql
psql -d <db> -f supabase/tests/phase10_access_tests.sql
bash supabase/tests/phase10_concurrency_test.sh <db>     # RUN LAST: leaves fictional rows behind
# Browser (needs a production build running on :3110):
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:9 NEXT_PUBLIC_SUPABASE_ANON_KEY=x npx next start -p 3110 &
LIVE_ORIGIN=http://localhost:3110 npx tsx --test tests/e2e/live-results-ui.test.ts
# staff-ui-harness.test.ts: see the setup note at the top of that file (temporary pages, never deploy them)
```

## Results
| Area | Result |
|---|---|
| Typecheck / lint / build | pass / 0 errors (15 existing warnings) / pass |
| Unit tests | 72 pass (math, ties, zero eligible, rate limiter, dashboard mapping) |
| `phase10_local_sql_tests.sql` | 16 pass |
| `phase10_access_tests.sql` | 11 pass |
| Concurrency (50 simultaneous uses of one token; 49 votes racing 49 publish calls) | 1 ballot only; snapshot reconciles |
| Phase 7, 8, 9, 9-tracking SQL suites with Phase 10 applied | pass (53 / 88 / ok / 46 checks) |
| `live-results-ui.test.ts` | 11 pass (unpublished, published, filter by id, election selector on desktop and phone, API failure, no clipping at 1440/1280/1100/768/390) |
| `staff-ui-harness.test.ts` | 9 pass (real dashboard and Results panel components fed fictional API data) |
| Server endpoint checks | cron 401 without or with a wrong secret; cron inert while publication is off; 61st request/min gets 429; bad id 400; staff results without a session 401 |

## Spec test list (section 17) and status
1 one ballot: pass. 2 duplicate: pass. 3 replay: pass. 4 fifty concurrent: pass. 5 election closing during submission: **database locking tested; HTTP path not tested**.
6 single choice: pass. 7 multiple choice: pass. 8 abstention: pass. 9 candidate-position validation: pass. 10 reconciliation: pass.
11 turnout: pass. 12 zero eligible: pass. 13 election-specific stats: pass (scoped by election id in every query).
14 unauthorized results access: pass at API (401) and database level. 15 organizer restrictions: pass (database level, 11 checks); **not tested with real signed-in sessions**.
16 public raw ballot access: pass (anon has no privileges on ballot tables). 17 Realtime subscription security: by design only `result_notices` (id and version); **not tested on real Supabase**.
18 Realtime reconnection: **not tested** (polling fallback ran). 19 delayed publication: pass. 20 batch publication: pass. 21 small-cohort suppression: pass.
22 failed-transaction rollback: pass (rejected ballots leave no rows). 23 dashboard updates: pass in harness. 24 public results updates: pass (intercepted API).
25 mobile responsiveness: pass (390 px). 26 previous-phase regression: pass.

## Still needs your environment
Real Supabase (migration, Realtime publication, reconnection), real signed-in admin and organizer sessions, an HTTP test of an election closing mid-submission,
the PowerShell installer on Windows, a real end-to-end vote with Phase 9 enabled, and the independent privacy and security review.
