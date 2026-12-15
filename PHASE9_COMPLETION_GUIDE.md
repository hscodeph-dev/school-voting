# School Voting - Phase 9 Completion and Acceptance Guide

**This package is NOT a finished anonymous voting implementation.** It contains a safe additive scaffold and the precise completion gates. Earlier Phase 7 and Phase 8 packages had unfinished functionality. No real voting should be enabled.

## Installation into Phases 1-8
1. Back up/commit the current project: `git status`, `git add .`, `git commit -m "Backup before Phase 9"`, `git branch backup-before-phase9`.
2. Extract this ZIP into a separate folder. Run `.\INSTALL_SAFE.ps1 -ProjectPath "C:\path\to\school-voting"` in PowerShell.
3. The installer stops if an existing route or migration would be overwritten. Do not force overwrite. It does not modify `.env.local`, `.git`, package.json, homepage, admin dashboard, or earlier migrations.
4. In a disposable Supabase project, check migration history. If the earlier Phase 9 ballot-safety migration already ran, **do not run this equivalent migration again**. Otherwise review and run `202612160008_phase9_ballot_safety.sql` once after Phases 2-8 migrations.
5. In your existing project run `npm install`, `npm run typecheck`, `npm run lint`, `npm run build`, `npm run dev`.
6. Check `/vote/review`; POST `/api/vote/submit` must return HTTP 503 until implementation is independently approved.
7. Verify Phase 1-8 pages and protected admin/organizer access. Only push to the existing private GitHub repo and Vercel restricted development preview after checks pass.

## Required implementation
- Finish Phase 7: registered Student ID, Supabase Auth email OTP, Brevo SMTP, secure verified election session, anti-enumeration and replay protection.
- Finish Phase 8: election lifecycle, approved candidates, correct positions, required/optional/max selections, abstentions and election-specific eligibility.
- Design an independently reviewed unlinkable one-time voting authorization. Do not store identity, session identifiers, authorization tokens or correlatable request/timestamp metadata alongside ballots.
- Implement candidate selection and ballot review matching approved Vote Now, Ballot Review and Voting Confirmation reference screens.
- Implement a single atomic Postgres transaction: verify election open, eligibility, valid authorization, candidate-election-position mapping and selection rules, consume authorization exactly once, insert anonymous ballot and selections, commit or roll back all operations.
- Enforce concurrency-safe duplicate prevention at the database level. Handle two tabs, double-clicks, retries and election closing during submission.
- Show success only after confirmed commit; provide a receipt with no ballot choice or identity linkage.
- Prevent public, organizer and admin clients from reading raw ballot choices. Audit privileged SQL/service-role access and indirect log/timing/realtime correlation.
- Design privacy-safe aggregate publication for Phase 10; do not stream raw ballot insertions.

## Mandatory acceptance checklist
- [ ] Phase 7 OTP and verified session pass end-to-end tests.
- [ ] Phase 8 election status, candidate approval and position rules pass tests.
- [ ] Invalid/expired/replayed/cross-election authorization rejected.
- [ ] Required/optional/abstention and single/multi-choice validation enforced server-side.
- [ ] Wrong-election or wrong-position candidate rejected.
- [ ] Already-voted student rejected.
- [ ] 50 parallel requests with one test authorization produce at most one accepted ballot.
- [ ] Simulated mid-transaction failure fully rolls back ballot and eligibility consumption.
- [ ] Election closing during submission cannot accept unauthorized ballots.
- [ ] No direct or indirect identity-to-choice correlation in schema, logs, receipts or Realtime.
- [ ] Public/admin/organizer roles cannot retrieve individual ballot selections.
- [ ] Candidate/position totals reconcile with accepted ballots, including abstentions and multiple selections.
- [ ] 320/390/768/1024/1440px UI, keyboard access, validation and screenshot comparisons pass.
- [ ] Phases 1-8 regression tests, TypeScript, lint and production build pass.
- [ ] Independent security and privacy review completed with residual risks documented.
- [ ] Development Vercel deployment, HTTPS, secrets and Supabase RLS verified.

## Deployment commands
After passing checks: `git status`; `git diff --check`; `git add .`; `git commit -m "School Voting Phase 9 completion"`; `git push origin main`. Review Vercel build logs and verify deployment. Never commit `.env.local`, service-role credentials or real student records.

## Status and limitations
No functional ballot submission or verified anonymity is included. The existing combined project has not been supplied, so no file-by-file compatibility, build, Supabase or visual tests were possible. Do not proceed to Phase 10 live counting until all gates pass.
