# Phase 9 (Option B) Installation Steps

Do these in order. Do NOT enable voting. Voting stays off until the independent review is signed off.

## 0. Prerequisites
- Phase 7 and 8 migrations already applied on the real project (they are, per your Phase 7 success).
- A **disposable** Supabase development project for the first test run. Do not test on the live project.

## 1. Back up
In Supabase → Database → Backups, confirm a recent backup exists before changing anything.

## 2. Apply migrations on the DISPOSABLE project (SQL Editor, in order)
1. `supabase/migrations/202612160008_phase9_ballot_safety.sql` (if not yet applied)
2. `supabase/migrations/202612170001_phase9_option_b_authorization.sql`

Expected: both run without error. The second drops the empty `voting_authorizations` placeholder and creates `voting_tokens`.

## 3. Run the SQL tests (disposable project only)
Run `supabase/tests/phase9_option_b_local_tests.sql` through a local PostgreSQL or the Supabase CLI (`psql` connection string). Expected final line: `passed 32, failed 0`. The file ends with ROLLBACK, so no data remains.

## 4. Run the concurrency test (disposable project only)
`DB=<disposable_db> PSQL=psql N=50 bash supabase/tests/phase9_option_b_concurrency_test.sh`
Expected: `CONCURRENCY_PASS`. This test commits fictional data, so use a database that can be reset.

## 5. Application environment
Add to `.env.local` and to Vercel (Production and Preview) only:
`VOTING_ENABLED=false`

Leave `LOGIN_RATE_LIMIT_SECRET` as it is now. Do not rotate it.

## 6. Code
Copy these files into the project, replacing the existing submit route:
- `src/lib/voting.ts` (new)
- `src/app/api/vote/token/route.ts` (new)
- `src/app/api/vote/submit/route.ts` (replaces the 503 stub)
- `.env.example` (adds VOTING_ENABLED=false)
- `docs/PHASE9_PRIVACY_REVIEW.md`, `docs/PHASE9_TEST_RESULTS.md`, `docs/PHASE9_INSTALL.md`
- `supabase/migrations/202612170001_phase9_option_b_authorization.sql`
- `supabase/tests/phase9_option_b_local_tests.sql`, `supabase/tests/phase9_option_b_concurrency_test.sh`

No page, component, or CSS file changes. The front end layout is unchanged.

## 7. Verify locally
```
npm run typecheck
npm run lint
npm run dev
```
Confirm: `POST /api/vote/submit` returns 503 with the "pending security and anonymity review" message (voting disabled). Confirm the Vote Now page still looks the same.

## 8. Deploy
Push to GitHub. Vercel redeploys automatically. Then in Vercel, confirm VOTING_ENABLED is false or absent for Production.

## 9. Independent review (required before any voting)
Send `docs/PHASE9_PRIVACY_REVIEW.md` to the reviewer. Record their decision in that file. Only after written sign-off may VOTING_ENABLED be set to true, and only on a disposable election first.

## 10. Phase 10
Phase 10 starts only after your approval of Phase 9. Phase 10 steps are issued separately once its scope is confirmed.
