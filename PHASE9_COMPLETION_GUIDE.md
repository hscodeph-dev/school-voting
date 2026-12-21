# Phase 9 completion guide

**Status: Phase 9 is COMPLETE for development.** The project owner tested it end to end and reported everything
working (21 December 2026). **It is not approved for real elections.** Voting stays OFF
(`PHASE9_VOTING_ENABLED=false`) until the independent review in section 3 is signed off.

Sign-off record (fill in as each step happens):

| Step | Status |
|---|---|
| Built and tested in the sandbox (SQL, concurrency, unit, browser) | Done. See `docs/PHASE9_TEST_RESULTS.md` |
| Owner end-to-end testing | Reported working, 21 December 2026 (details not recorded here) |
| Independent security and privacy review | **Not done.** Reviewer, date, result: ______ |
| Enabling voting for a real election | **Not allowed yet** |

## 1. What works

- Student flow: Student ID, email code (Phase 7), **Continue to Ballot**, pick candidates, review,
  submit, confirmation. With the flag OFF the same screens work but selecting and submitting are locked.
- Anonymous ballots by blind signature. The server signs a blinded token and never sees the real token, so no
  stored row links a student to a ballot.
- **A failed submission can be finished.** After a ballot is issued, the signed ballot is kept in that browser tab
  (session storage, never localStorage) until completion is confirmed. A dropped connection, refresh or restored tab
  finishes with the SAME token, so it can never create a second ballot.
- **Completion is confirmed separately.** After the ballot is accepted the browser calls `/api/vote/complete`.
  The submit request still carries no student identity.
- **Voting status for staff.** Super Admins and assigned organizers (with the "students" permission) see, on the
  election page, who is Complete, In progress, Failed or Not voted. A student is Failed when they got a ballot,
  never confirmed, and about 40 minutes have passed.
- **Clearing a failed student** lets them verify and vote again. Organizers can clear only when accepted ballots equal
  confirmed completions (which proves no failed student has a recorded ballot). Otherwise only a Super Admin can clear,
  after a warning. Every clear is written to the audit log with the reason.
- Organizer accounts and election assignments on the admin pages.
- **Organizers must replace the temporary password.** After signing in with it, a required "Set your new password"
  window (new + confirm password) appears and the dashboard stays hidden until it is done. Enforced on the server.
  The Super Admin can reset an organizer's password from the Organizers page.
- Redesigned Super Admin and Organizer sign-in pages, plus matching password recovery pages.

## 2. Apply and test

See `docs/PHASE9_INSTALL.md`. Migrations in order after the Phase 8 ones:
`202612160008`, `202612170010`, `202612200001`, `202612210001`, `202612220001`.

## 3. Gates before voting can be enabled (all still open)

1. Run the migrations and SQL tests on a **disposable real Supabase project**, and check RLS there.
2. Run the Phase 7 live smoke test (real Supabase Auth and Brevo email) on a deployed preview.
3. Generate one signing key per election, store it only as a server secret (`BALLOT_SIGNING_KEYS`), delete the key file.
4. Use Node 24 or later on Vercel (the blind-signature library declares it).
5. Make sure no proxy, WAF or APM records request bodies for `/api/vote/*`, and set log retention.
6. Decide how to reduce timing correlation (see the privacy design, section 4).
7. Run the live API and browser tests (their `svlive` fixture data is not in this repository yet).
8. Independent security and privacy review with written sign-off.
9. Only then enable `PHASE9_VOTING_ENABLED`, first for a disposable election with test students.
10. Your approval before starting Phase 10.

## 4. Known limits (accepted, documented)

- A student who loses the tab (or the browser storage) after a ballot was issued is shown as Failed and needs a clear.
- Clearing cannot prove an individual's ballot was not recorded. It compares totals, and a later double vote shows up as
  "recorded ballots exceed confirmations" in the panel. See `docs/PHASE9_PRIVACY_DESIGN.md`, section 4, items 9 and 10.
