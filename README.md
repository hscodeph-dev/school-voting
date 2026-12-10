# School Voting · Phase 2 (cumulative project)

**Status:** database schema + deny-by-default RLS foundation. Includes the Phase 1 UI scaffold and all original reference images. **Not production-ready.** Voting, OTP, admin login, realtime counting, and CMS are not implemented.

## Install (Windows PowerShell)
1. Extract ZIP, open `school-voting-phase2` in VS Code.
2. Install Node.js 20.9+ (LTS recommended), Git and VS Code.
3. In terminal: `npm install`.
4. Run: `Copy-Item .env.example .env.local` (values optional for the Phase 2 preview).
5. Run: `npm run dev` and open http://localhost:3000.
6. Run `npm run typecheck`, `npm run lint`, `npm run build`.

## Supabase: migrate to a NEW, EMPTY development project
1. Create a Supabase project, then open **SQL Editor**.
2. Copy and execute `supabase/migrations/202612090001_phase2_schema.sql` **once**.
3. Copy and execute `supabase/migrations/202612090002_phase2_rls.sql` **once**.
4. Copy and execute `supabase/migrations/202612090003_phase2_integrity.sql` **once**.
5. Run the **read-only** queries in `supabase/tests/phase2_readonly_checks.sql`.
6. Review **Table Editor** and confirm all 27 tables appear and have RLS enabled.
7. Do not insert real students, issue OTPs or attempt to cast ballots. Do not disable RLS to fix an error.

These SQL scripts are **not idempotent**: do not run twice. Do not run against an existing production project. Take a backup before applying any later migration. No privileged account is automatically created; Phase 3 will establish secure account provisioning.

## GitHub
1. Create an empty private repository `school-voting`.
2. From the project directory: `git init`; `git add .`; `git commit -m "School Voting Phase 2 database foundation"`; `git branch -M main`.
3. `git remote add origin https://github.com/YOUR_USERNAME/school-voting.git` (replace placeholder).
4. `git push -u origin main`. If remote exists, use `git remote set-url origin ...` instead.
5. Never commit `.env.local`, service-role keys or production student records. Enable repository secret scanning and branch protection where available.

## Vercel development preview
1. Import GitHub repository into Vercel.
2. Select Next.js, repository root, default build command.
3. No Supabase credentials are needed for the Phase 2 UI scaffold.
4. Deploy as **development preview only** and check `/api/health` shows `phase: 2` and `productionReady: false`.
5. HTTPS and preview access restrictions should be configured; this is not a live voting deployment.

## Security measures
- RLS enabled on every application table.
- Read access limited to published public content and explicitly scoped authenticated roles.
- No client write policies in Phase 2; privileged service roles and SQL editor bypass RLS and require separate protection.
- Ballot, OTP and security/audit tables have client grants revoked.
- Unique student IDs per school, election-scoped eligibility, candidate-position same-election keys, organizer-school assignment trigger.
- No ballot submission RPC; anonymity is **not yet established**.

## Acceptance criteria
- [ ] All three migrations execute in order in a clean Supabase development project.
- [ ] Read-only checks report 27 tables with RLS enabled.
- [ ] Anonymous users cannot read students, eligibility, ballot selections or audit records.
- [ ] Anonymous users cannot insert, update or delete election records.
- [ ] Duplicate student IDs within one school are rejected (test with disposable sample records only).
- [ ] Cross-election candidate-position references fail.
- [ ] Cross-school organizer assignment fails.
- [ ] Next.js app builds and homepage renders at desktop and mobile widths.
- [ ] No credentials committed.

## Known limitations and troubleshooting
- **No database execution was available in the package build environment.** Migration SQL must be validated on a disposable Supabase project before approval.
- If SQL fails at a step, stop. Do not blindly rerun the entire file; inspect the failed statement and use a fresh disposable project if needed.
- `relation already exists`: you already ran the script or the project is not empty.
- `permission denied`: use the project's authorized SQL Editor owner account, not a public API key.
- RLS hides records: this is expected; Phase 3 will provision identities and roles.
- `Repository not found`: check the remote URL and GitHub access.
- `npm` not recognized: install Node.js and restart terminal.
- `port 3000 in use`: `npm run dev -- -p 3001`.
- No SMTP setup is required until Phase 7. Brevo quotas must be assessed before real election planning.

See `docs/ARCHITECTURE.md`, `docs/ROADMAP.md`, `docs/UI_REFERENCE_MAP.md`, `docs/TEST_RESULTS.md`.
