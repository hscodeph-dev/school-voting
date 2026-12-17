# Phase 9 Test Results

Every result below was produced by running the command shown in this sandbox. Nothing is
marked as passing unless it was executed.

## Environment

- PostgreSQL 16. Test databases use a minimal stub of Supabase Auth (`auth.uid()` reads JWT claims
  the way Supabase does). The live database `svlive` runs the same 12 migrations, in order.
- PostgREST 12.2.3 serves the schema. A small test-only proxy exposes it at `/rest/v1`, as
  Supabase does. `service_role` has `BYPASSRLS`, as Supabase's service role does.
- Next.js production build (`next start`) on Node 22 for the live run. Unit tests run on Node 22
  and Node 24. The blind-signature library declares Node 24; production should use Node 24.
- Headless Chromium 158 (`@sparticuz/chromium`) driven by `puppeteer-core` 26.2.0.

## Results

| Suite | Command | Result |
|---|---|---|
| Migrations (12, in order) | psql, ON_ERROR_STOP=1 | applied cleanly |
| Phase 7 SQL | `supabase/tests/phase7_local_sql_tests.sql` | 53 / 53 |
| Phase 8 SQL | `supabase/tests/phase8_local_sql_tests.sql` | 88 / 88 |
| Phase 9 SQL | `supabase/tests/phase9_local_sql_tests.sql` | 36 / 36 |
| Phase 7 concurrency | `phase7_concurrency_test.sh` | 4 / 4 |
| Phase 8 concurrency | `phase8_concurrency_test.sh` | 9 / 9 |
| Phase 9 concurrency | `phase9_concurrency_test.sh` | 8 / 8 |
| Unit tests (blind tokens, client protocol, rules, drafts, origin rule) | `npm run test:voting` | 33 / 33 (Node 22); 33 / 33 on Node 24 |
| Live API end to end (real server + DB) | `npx tsx --test tests/e2e/voting-live.test.ts` | 13 / 13, repeatable |
| Live browser end to end (headless Chromium) | `npx tsx --test tests/e2e/voting-browser.test.ts` | 7 / 7 (final run after the confetti and election-photo additions) |
| Typecheck | `npm run typecheck` | pass |
| Lint | `npm run lint` | 0 errors, 19 warnings: `<img>` for signed candidate photos (intentional, two places), one pre-existing warning in `admin/api.ts`, and the remaining pre-existing warnings from the earlier codebase |
| Production build | `npm run build` | pass; `/api/vote/*` and `/vote/*` routes compiled |
| Mutation check: spent-token uniqueness removed | live API suite | caught (concurrency test failed); constraint restored and confirmed |

## What the browser tests exercised

1. Vote-now shows only live data for a verified student: election title, dates, candidates,
   the verified profile. The pending candidate is not shown. No demo values appear.
2. Selecting candidates across positions, reviewing, confirming, submitting, and reaching the
   confirmation screen. The database gains exactly one ballot and one spent token.
3. A double click on the final confirm button records exactly one ballot.
4. A student who already received a ballot sees the "already received" state, and every
   select and review control is disabled.
5. Selections survive moving to review and back through Edit.
6. Phone width (390 px): no horizontal scrolling.
7. Browser storage holds the candidate choices only. No token, signature, name, or student code.

## Defects found and fixed while testing

- **Browser POST refused.** Headless Chromium omits the `Origin` header on same-origin POST
  requests and sends `Sec-Fetch-Site: same-origin` instead. The strict origin check refused real
  issuance requests. Fixed for the two voting POST routes only (`src/lib/voting/request-origin.ts`):
  a request with no `Origin` is accepted only when Fetch Metadata says same-origin. A cross-site
  request carries a different `Origin` and is still refused. Covered by 4 unit tests.
- **Stale server during testing.** A failed stop left the old process on the port, so tests ran
  against old code. The procedure now stops servers by PID and checks the port afterwards.
- **Test-setup defects (not product defects):** duplicate-run state not reset (fixed with a reset
  in `before`), a placeholder test that asserted nothing (replaced with a real closing test),
  a regex edit that truncated the browser test file (rewritten in full), and the browser client's
  `__name` helper not present in the page.

## Not yet tested (required before enabling voting)

- The email one-time-code path (Supabase Auth, Brevo SMTP). Live sessions were created with the
  same database functions the verification flow uses, but the email step was not exercised.
- The real Supabase project. Everything above ran against the local stand-in.
- Election-closing during a browser submission (covered at API level, not in the browser).
- Other public pages still contain placeholder content.
- Independent security and privacy review. See `docs/PHASE9_PRIVACY_DESIGN.md`.

## Known limitations

See `docs/PHASE9_PRIVACY_DESIGN.md` sections 3 and 4. Anonymity is not claimed as complete.
