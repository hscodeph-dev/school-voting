# Phase 9 Installation Guide (beginner-friendly)

This package contains ONLY the Phase 9 files. It does not contain Phases 1 to 8.
Phase 9 is **engineering-complete for review but NOT approved for real elections**.
Voting stays disabled until the independent security and privacy review in
`docs/PHASE9_PRIVACY_DESIGN.md` is complete and signed off.

## Part A: Local installation

1. **Back up your project first.** Copy the whole `school-voting` folder somewhere safe.
2. **Extract this ZIP** to a folder of your choice, for example `Downloads/School_Voting_Phase_9_Completion_Only`.
3. **Open your existing project folder** (the one that contains `package.json` and `src/`) in VS Code.
4. **Run the safe installer in preview mode first.** It changes nothing:

   ```bash
   bash /path/to/School_Voting_Phase_9_Completion_Only/install-phase9.sh /path/to/school-voting
   ```

   Read the report. It lists every file it would add, every file it would replace, and every
   file that conflicts. Backups are not made in preview mode.

5. **Apply the changes** once the report looks right:

   ```bash
   bash /path/to/School_Voting_Phase_9_Completion_Only/install-phase9.sh /path/to/school-voting --apply
   ```

   Before replacing anything, the installer copies the original file into
   `school-voting/.phase9-backup-<timestamp>/`. Keep that folder until you have tested.

6. **Files you must NOT change:** `.env.local`, `.git/`, your existing SQL migrations
   (`supabase/migrations/202612*_phase[2-8]*.sql`), and approved UI reference images in
   `design-references/`. The installer never touches them.

7. **Package changes that the installer does not apply automatically:**
   `package.json` and `package-lock.json`. The installer reports the exact command instead:

   ```bash
   npm install @cloudflare/blindrsa-ts@0.4.6 --save-exact
   npm install -D tsx@^4.23.16 puppeteer-core@26.2.0 @sparticuz/chromium@158.0.1 --save-exact
   ```

   Or copy the two files from this package if your `package.json` has no other changes.

8. **Dependencies:** run `npm install` once after the packages above are in place.

## Part B: Supabase

**Never run these steps against your production project first.** Use a disposable project.

1. Open the Supabase SQL editor for the **disposable** project.
2. Run the migrations in order. The Phase 9 migration is:
   `supabase/migrations/202612170010_phase9_anonymous_ballots.sql`
   It must run **after** `202612160008_phase9_ballot_safety.sql`.
3. **Verify the database** (optional but recommended). The local SQL test suites need a local
   PostgreSQL 16 with the stub in `tests/local-stack/stub-auth.sql`. See the test results document.
4. **Row Level Security:** the migration enables RLS on `spent_ballot_tokens` and revokes all
   client access. Confirm in the Table Editor that `anon` and `authenticated` cannot read
   `ballots`, `ballot_selections` or `spent_ballot_tokens`.
5. **Functions:** `phase9_claim_ballot_token` and `phase9_submit_ballot` must show execute
   rights for `service_role` only.

## Part C: Local testing (exact commands)

```bash
npm install
npm run typecheck
npm run lint
npm run test:voting          # 33 unit tests, no services needed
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

The live and browser tests need a running stack (`tests/local-stack/`). Those tests are
**not** part of `npm run test:voting`.

## Part D: GitHub

```bash
git status
git add .
git commit -m "School Voting Phase 9 Completion"
git push origin main
```

Check `git status` before `git add .`. These files must **not** appear: `.env.local`,
`election-key.json`, anything under `.phase9-backup-*`, `node_modules/`, `.next/`.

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
