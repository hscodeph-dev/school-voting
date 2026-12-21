# Phase 9 Installation Guide (beginner-friendly)

> **Current design: blind-signature ballots.** The earlier experiment with hashed one-time cookie
> tokens (called "Option B" in an older commit) was removed. The documents below call the
> blind-signature design "Option B" in places; it is the only design in this repository.
> The single switch is `PHASE9_VOTING_ENABLED` (server only). Nothing else turns voting on.

## What a tester sees when voting is ON

1. Home or Elections page, **Vote Now**, enter the Student ID, **Verify Student ID**.
2. Phase 7 email code, then **Confirm Identity**.
3. **Continue to Ballot** (this is `/vote-now`): pick candidates, **Review My Ballot**.
4. `/vote/review`: the browser requests a blinded token, submits the ballot, then shows the confirmation page.

With the flag OFF the same screens work up to step 3, but candidate buttons and **Review My Ballot** are locked
and the page says that online voting is not open yet.

Phase 9 is **engineering-complete for review but NOT approved for real elections**.
Voting stays disabled until the independent security and privacy review in
`docs/PHASE9_PRIVACY_DESIGN.md` is complete and signed off.

## What staff see (Super Admin and organizers)

Open an election that is Ongoing, Paused or Completed. A **Voting status** section lists every eligible student as
**Complete**, **In progress**, **Failed** or **Not voted**, with filters, search and live counts (refreshes every 15 seconds).
It shows progress only. It never shows who anyone voted for.

A student is **Failed** when they received a ballot but never confirmed finishing, and about 40 minutes have passed.
A failed student has a **Clear** button. Clearing lets them verify by email code and vote again.

- Organizers need to be assigned to the election with the "students" permission (Organizer Assignments page).
- An organizer can clear only when the page says clearing is safe (accepted ballots equal confirmed completions).
- When some recorded ballots are unconfirmed, the page warns that a failed student may already have voted. Only a
  Super Admin can clear then, after a warning. Each clear needs a reason and is written to the audit log.

## Organizer first sign-in (temporary password)

When a Super Admin creates an organizer, the password they type is only **temporary**. The first time the organizer
signs in, the only thing they see is a "Set your new password" window with a New password field, a Confirm password
field, a strength meter and a live checklist. The dashboard stays hidden until they save.

- It is enforced on the **server**: the organizer pages are not rendered and every organizer API route answers
  "403 password_change_required" until the password is changed. Closing or reloading the window changes nothing.
- Rules: at least 12 characters, both fields match, not a common password, mixes letters with numbers or symbols
  (or is 16+ characters), does not contain the username or email name, and differs from the temporary password.
- An organizer can choose **Sign out instead**. They cannot skip the step.
- The Organizers page marks anyone still on a temporary password, and **Reset password** issues a new temporary
  password (for a lost password, or to move an older organizer to this flow). Open sessions are blocked too.
- To force everyone: `update public.organizer_users set must_change_password = true;`
- Every change and reset is written to the audit log (`password.changed`, `organizer.password_reset`).
- If the migration has not been run yet, sign-in keeps working but nothing is locked, and creating an organizer
  stops with a message telling you to run it. Run the migration first.

## Part A: Applying the update to your project

1. **Back up your project first.** Copy the whole `school-voting` folder somewhere safe. Do not work inside OneDrive
   sync if you can avoid it (it locks files while `npm run dev` is running).
2. **Extract the update ZIP over your project folder** (the one with `package.json` and `src/`), allowing overwrite.
3. **Delete the files listed in `REMOVE_THESE_FILES.txt`** from the ZIP. They belong to a removed experiment.
4. **Never change:** `.env.local`, `.git/`, your earlier SQL migrations (`supabase/migrations/2026120*` and
   `2026121*` that you already applied), and approved reference images in `design-references/`.
5. Make sure `public/images/vote-now/hero-building.jpg` is committed (`git add public/images/vote-now/`). The Vote Now
   page uses it and it was never added to git.
6. `npm install`. The needed packages are already in `package.json`
   (`@cloudflare/blindrsa-ts`, `tsx`, `puppeteer-core`, `@sparticuz/chromium`).

## Part B: Supabase

**Never run these steps against your production project first.** Use a disposable project.

1. Open the Supabase SQL editor for the **disposable** project.
2. Run the migrations in order. After the Phase 8 migrations, run these, each once:
   1. `202612160008_phase9_ballot_safety.sql`
   2. `202612170010_phase9_anonymous_ballots.sql`
   3. `202612200001_phase9_remove_option_b.sql`: removes the abandoned hashed-token objects
      (`voting_tokens`, `issue_voting_token`, `submit_ballot`). Safe on a database that never had them.
   4. `202612210001_phase9_vote_tracking.sql`: adds per-student progress (issued, completed, cleared) and the
      functions behind the Voting status section.
   5. `202612220001_organizer_force_password_change.sql`: adds `organizer_users.must_change_password`. Run it
      **before** deploying this version of the code. New organizers are created locked; existing organizers
      stay unlocked so nobody is surprised.
3. **Verify the database** (optional but recommended). The local SQL test suites need a local
   PostgreSQL 16 with the stub in `tests/local-stack/stub-auth.sql`. See the test results document.
4. **Row Level Security:** the migration enables RLS on `spent_ballot_tokens` and revokes all
   client access. Confirm in the Table Editor that `anon` and `authenticated` cannot read
   `ballots`, `ballot_selections` or `spent_ballot_tokens`.
5. **Functions:** `phase9_claim_ballot_token`, `phase9_submit_ballot`, `phase9_complete_ballot`,
   `phase9_vote_status`, `phase9_vote_summary` and `phase9_clear_failed_ballot` must show execute
   rights for `service_role` only.

## Part C: Local testing (exact commands)

```bash
npm install
npm run typecheck
npm run lint
npm run test:voting          # 47 unit tests, no services needed
npm run build
npm run dev                  # http://localhost:3000
```

Voting is OFF by default. To test locally with voting on, set these in `.env.local`
(**never commit this file**):

```
PHASE9_VOTING_ENABLED=true
BALLOT_SIGNING_KEYS={"<election-uuid>":"<base64 PKCS#8 key>"}
```

Create an election key with:

```bash
npm run ballot:key -- <election-uuid> ./election-key.json
```

The private key goes into `BALLOT_SIGNING_KEYS` and the file is then deleted. Never commit it.

The SQL and concurrency suites need a local PostgreSQL 16 with `tests/local-stack/stub-auth.sql`
(see `docs/PHASE9_TEST_RESULTS.md`). The live and browser tests need a running stack (`tests/local-stack/`) and
fixture data that is not in this repository yet. They are **not** part of `npm run test:voting`.

## Part D: GitHub

```bash
git status
git add .
git commit -m "Phase 9: failed-vote recovery, voting status, organizers"
git push origin <your-branch>
```

Check `git status` before `git add .`. These files must **not** appear: `.env.local`,
`election-key.json`, `node_modules/`, `.next/`.

## Part E: Vercel

1. **Node version:** set Project Settings, then Node.js Version, to **24.x**.
   The blind-signature library requires Node 24.
2. **Environment variables** (Settings, Environment Variables, Production only at first):
   - `PHASE9_VOTING_ENABLED` = `false` (keep OFF until the review is complete)
   - `BALLOT_SIGNING_KEYS` = the JSON map, marked **Sensitive**
   - The existing Supabase variables, unchanged
3. **Do not** prefix `BALLOT_SIGNING_KEYS` or `PHASE9_VOTING_ENABLED` with `NEXT_PUBLIC_`.
4. **Deploy** from GitHub. Check that `/api/vote/token` returns 503 while the flag is `false`.
5. **HTTPS:** Vercel serves HTTPS by default. Confirm the padlock in the browser.
6. **Logs:** in Vercel, set the log retention period you have approved. Request logs contain IP
   addresses and times. See the privacy design, section 4.
7. **Deployment test:** with the flag OFF, open `/vote-now` and confirm it shows the
   verification prompt, with no demo data.

## Troubleshooting

- **Build fails on `@cloudflare/blindrsa-ts`:** check the Node version is 24.x.
- **`/api/vote/token` returns 503:** the flag is off, or `BALLOT_SIGNING_KEYS` has no entry for
  the election.
- **Ballot page says "not available yet":** voting is disabled. Expected until the review passes.
- **Submit says "temporarily unavailable":** the database call failed. Check the Supabase logs
  and that the Phase 9 migration ran.
