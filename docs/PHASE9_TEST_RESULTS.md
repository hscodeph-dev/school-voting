# Phase 9 (Option B) Test Results

Environment: local PostgreSQL 16 with Supabase-style roles (anon, authenticated, service_role) and a stub auth schema. Not Supabase-hosted.

| Test | Command | Result |
|---|---|---|
| All migrations apply in order on a fresh database | psql -v ON_ERROR_STOP=1 for each file | PASS |
| Phase 9 SQL suite (issuance, submission rules, replay, closed election, privacy columns, access control) | supabase/tests/phase9_option_b_local_tests.sql | PASS: 32 of 32 |
| Concurrency: 50 parallel submissions with one token | supabase/tests/phase9_option_b_concurrency_test.sh (N=50) | PASS: 1 success, 49 rejected, 1 ballot |
| TypeScript typecheck | npx tsc --noEmit | PASS |
| ESLint on whole project | npm run lint | PASS: 0 errors, 16 existing warnings, 0 in new files |

## Not run (must be done before sign-off)
- `npm run build` against the real environment variables.
- Live Supabase run of the migration and tests on a disposable development project.
- Browser test of /api/vote/token and /api/vote/submit with a real verified session.
- Cookie flags checked in a deployed HTTPS environment (__Host- prefix, Secure).
- Visual and responsive checks. No UI was changed in this phase.
- Independent security and privacy review (see PHASE9_PRIVACY_REVIEW.md).

## Coverage gap found during testing
The `selection_required` rule (a position with no minimum and no abstention) is not exercised by the fixtures. Add a position with min 0 and allow_abstain false before sign-off.
