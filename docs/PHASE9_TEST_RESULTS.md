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

---

## Completion pass verification (21 December 2026)

Environment: a disposable PostgreSQL 16.16 database with the stub `auth` and `storage` schemas
(`tests/local-stack/stub-auth.sql`), NOT a real Supabase project. All 14 migrations in
`supabase/migrations/` were replayed in filename order on a fresh database with no errors.

| Check | Result |
|---|---|
| `npm run typecheck` | passed |
| `npm run lint` | 0 errors (warnings are existing) |
| `npm run test:voting` | 47 of 47 (includes resume after failure, completion, completion token) |
| `next build` | compiled successfully |
| Phase 9 SQL (`phase9_local_sql_tests.sql`) | 36 passed, 0 failed |
| Phase 9 tracking SQL (`phase9_tracking_sql_tests.sql`) | 46 passed, 0 failed |
| Phase 9 concurrency (`phase9_concurrency_test.sh`) | 8 passed, 0 failed (50 parallel submissions, 1 accepted) |
| Phase 9 tracking concurrency (`phase9_tracking_concurrency_test.sh`) | 6 passed, 0 failed (20 parallel clears, 1 wins; 25 clear-vs-complete races, always consistent) |
| Phase 7 SQL / concurrency (regression) | 53 of 53 / 4 of 4 |
| Phase 8 SQL / concurrency (regression) | 88 of 88 / 9 of 9 |
| Vote Now browser check, mocked ballot data (`tests/e2e/vote-now-ui-mock.mjs`) | 16 passed, 0 failed |
| Voting status panel, headless browser, mocked API (temporary harness page, not kept) | 17 passed, 0 failed |

What the tracking tests cover: bucketed issuance time, in-progress and failed detection (including legacy rows with no time),
completion idempotency, clear refused for in-progress, not-voted, completed and closed-election cases, clear allowed only when
accepted ballots equal confirmations (organizer path) and forced only by the Super Admin path, no change to ballot tables,
execute rights for `service_role` only, and that no ballot table gained a student, session, issuance or completion column.

NOT run in this pass, so still open:

- The live API test (`tests/e2e/voting-live.test.ts`) and the full browser test: the `svlive` fixture data they
  expect is not in the repository, and they need PostgREST and the signing key set up.
- The `/api/vote/complete` and `/api/admin/elections/[id]/voting` routes against a real Supabase project. Their database
  functions are tested above, and the pages are tested against mocked responses, but the route handlers themselves
  (cookie handling, role checks) have only been typechecked, linted and built.
- Anything against a real Supabase project (RLS on the hosted database, Auth, Storage).
- Real email delivery (Brevo) and the Phase 7 live smoke test on a deployed site.
- The independent security and privacy review. Voting must stay off until it is signed off.


---

## Organizer password change and sign-in redesign (21 December 2026)

| Check | Result |
|---|---|
| `npm run typecheck`, `npm run lint` (0 errors), `next build` | passed |
| `npm run test:voting` | 66 of 66 (adds 9 password-policy and 10 change-password tests) |
| Migrations replayed on a fresh PostgreSQL 16 database | 15 of 15, no errors; the new one is idempotent |
| New column defaults | existing organizers unlocked, organizers created with the flag locked |
| Phase 7 / Phase 8 SQL regression on that database | 53 of 53 / 88 of 88 |
| Sign-in, forgot and reset pages and the new-password window in a headless browser (mocked API, temporary harness page) | 54 passed, 0 failed |

The browser check covers both sign-in portals (error display, show/hide password, button states, redirect, links between
portals, 390px layout), the forced-change window (dialog semantics, focus, Escape does not close it, live checklist and strength meter,
server error display, success then a full page load, Sign out instead, 390px layout), and the recovery pages.
The unit tests cover the order of side effects: the password is changed first and the lock is lifted only afterwards.

NOT run, so still open:

- The server gate against a real Supabase session: `src/app/organizer/layout.tsx`, the `must_change_password` check in
  `guard()` and `activeRole()`, and the `/api/auth/change-password` and `/api/admin/organizers/[id]/reset-password`
  routes are typechecked, linted and built, and their logic is unit tested with fakes, but they have not been exercised
  against real Supabase Auth. Test it on a preview with a throwaway organizer (create one, sign in, confirm the window
  appears, change the password, confirm the dashboard loads, sign in again with the new password).
- Whether your Supabase project has "secure password change" enabled. If password changes are refused there, the window will show the error.


---

## Owner verification (21 December 2026)

The project owner reported that Phase 9 was tested and everything works. The environment, test accounts and steps were
not recorded in this repository. If you want a durable record, add them here (date, who, deployed preview or local,
which accounts) before the independent review.
