# Phase 7 — Test results

These are **actual results** from this build. Nothing below is claimed unless it was executed.

## What I could and could not test

| Layer | How it was tested | Real or simulated |
|---|---|---|
| SQL migrations 0001–0007 | Applied in order to **PostgreSQL 16** | Real Postgres; Supabase roles/`auth` schema were minimal stand-ins |
| SQL functions, RLS, grants | 53 assertions + 4 concurrency races (parallel `psql`) | Real |
| API routes + pages | Production build (`next build` + `next start`) driven over HTTP by 79 checks | Real app, real Postgres, real **PostgREST 12.2.3**; **Supabase Auth was a mock** |
| Supabase Auth (OTP send/verify, SMTP, Brevo) | Mock server that imitates `/otp`, `/verify`, admin users, password login | **SIMULATED — not tested for real** |
| Real email delivery, Brevo quota, SPF/DKIM | — | **Not tested. You must run the live smoke test (README Part D).** |
| Mobile / phone rendering | — | **Not tested on devices** (CSS is responsive by construction). |
| Installer | PowerShell 7.4 on Linux, 7 scenarios | Real script; not run on Windows PowerShell 5.1 (written to be compatible) |

## Build checks

| Check | Result |
|---|---|
| `npm run typecheck` | clean |
| `npm run lint` | 0 errors, 0 warnings |
| `npm run build` | success (all pages and API routes, including the 4 student APIs and the provisioning API/page) |

## SQL tests — `supabase/tests/phase7_local_sql_tests.sql`: **53 / 53 passed**
Rate limiter windows/cooldowns · 60 s cooldown and 3-per-hour cap (`reserve_student_otp`) · eligibility rules
(valid, case/space tolerant ID, unknown, inactive, ineligible, already voted, unprovisioned, non-ongoing election,
unknown election, ended election) · 5-attempt limit · expiry · consume-once · new challenge closes old ·
staff↔student identity separation (both directions) and one-Auth-user-one-student · session confirm/rotate/revoke/expiry ·
`anon` and `authenticated` blocked from every new table/function · `service_role` allowed · no plaintext-OTP column.

## Concurrency — `supabase/tests/phase7_concurrency_test.sh`: **4 / 4 passed**
25 parallel attempts → exactly 5 granted · 25 parallel consumes → exactly 1 wins · 30 parallel OTP requests → exactly 3 allowed ·
25 parallel session confirmations → exactly 1 wins.

## End-to-end — **79 / 79 passed** (against the production build)

| # | Your required test | Result | Notes |
|---|---|---|---|
| 1 | Valid Student ID | ✅ | one email requested, `createUser=false` |
| 2 | Invalid Student ID | ✅ | identical response, no email |
| 3 | Inactive student | ✅ | identical response, no email |
| 4 | Ineligible student | ✅ | identical response, no email |
| 5 | Already-voted student | ✅ | identical response, no email |
| 6 | Wrong election | ✅ | non-ongoing election → no email |
| 7 | Incorrect OTP | ✅ | generic 400; malformed codes rejected |
| 8 | Expired OTP | ✅ | both Supabase-side (mock) and server-side expiry |
| 9 | Correct OTP | ✅ | session cookie flags verified (`__Host-`, HttpOnly, Secure, SameSite=Strict, ≤900 s) |
| 10 | OTP replay | ✅ | old challenge cookie and reused code both refused |
| 11 | Resend cooldown | ✅ | 429 inside 60 s; new code works; old code dies |
| 12 | Maximum OTP requests | ✅ | 4th request in the hour refused, only 3 emails sent |
| 13 | Maximum verification attempts | ✅ | 5 wrong, then even the correct code refused |
| 14 | Concurrent verification | ✅ | 8 parallel → exactly 1 success, 1 session |
| 15 | Unauthorized account creation | ✅ | every OTP request used `create_user:false`; unprovisioned student gets nothing; only admins can provision |
| 16 | Unauthorized student lookup | ✅ | no name/email in any public response; identity page redirects without a session; student/admin cookies not interchangeable |
| 17 | Identity confirmation | ✅ | token rotated, old token dead |
| 18 | Identity rejection | ✅ | session revoked and cookie cleared |
| 19 | Session expiration | ✅ | page redirects, confirm → 401 |
| 20 | Email delivery failure | ✅ *(simulated provider)* | neutral response, nothing issued, security event logged |
| 21 | SMTP quota exhaustion | ✅ *(simulated provider)* | same as above |
| 22 | Mobile responsiveness | ⚠️ **not tested** | needs a real device/browser |

Also verified: CSRF/origin rejection on all five state-changing endpoints · challenge cookie holds no ID/email/OTP ·
no Supabase `sb-` cookie is ever issued to a student · responses ≥ 850 ms for real and unknown IDs ·
provisioning creates one identity, **refuses an email that belongs to an admin account**, is idempotent, and leaks no PII ·
**no OTP code appeared in the server log**.

### Previous phases re-checked
Public pages `/ /about /elections /candidates /how-to-vote /live-results /announcements /contact-us /vote-now /admin/login` → 200 ·
Super Admin login (Phase 3) → works · `/admin/dashboard`, `/admin/students` → 200 signed in, redirect to login signed out ·
logout works · Student Management loads. **Not exercised:** the Organizer login/dashboard pages (no organizer test account in the harness). No Phase 8 files exist in your project, so there was nothing to re-check there.

## Installer — 7 scenarios passed
1 dry run changes nothing (whole-tree hash identical) · 2 real run: 13 added, 6 replaced, 6 backups made, `.env.local` / `package.json` /
earlier migrations / Phase 3 files byte-identical · 3 re-run is a no-op · 4 an edited file is reported as CONFLICT and left untouched (exit 2) ·
5 `-Force` replaces it after backing up your edit · 6 wrong or missing folder refused · 7 a project missing Phase 1–6 files refused.
The installed project typechecks and lints clean and is byte-identical to the tested tree.

## What you still need to run (live)
README Part D — the 11-step smoke test with real Supabase Auth and real Brevo email.
