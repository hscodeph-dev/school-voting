# School Voting

Phases 1 to 9 of the school voting system (Next.js + Supabase).

**Phase 9 status: COMPLETE for development.** The anonymous-ballot flow, failed-vote recovery, voting status
and clearing, organizer password change, and the new sign-in pages are built, tested, and were verified working
by the project owner (21 December 2026). Voting is OFF by default (`PHASE9_VOTING_ENABLED=false`). It must stay off
for real students until the independent security and privacy review is signed off
(see `PHASE9_COMPLETION_GUIDE.md`, section 3). Tag: `phase-9-complete`.

## Start here
1. `PHASE9_COMPLETION_GUIDE.md`: what is done, what is left, and the exact order to finish.
2. `docs/PHASE9_INSTALL.md`: applying the update, Supabase migrations, local testing, Vercel.
3. `docs/PHASE9_TEST_RESULTS.md`: what was run and what passed. Only executed results are listed.
4. `docs/PHASE9_PRIVACY_DESIGN.md`: the protocol, guarantees, vote tracking, residual privacy risks.
5. `FILE_CHANGE_MANIFEST.md`: Phase 9 files and their SHA-256.

## Phase 9 contents
- `supabase/migrations/`: `202612170010` (anonymous ballots), `202612200001` (removes the abandoned
  hashed-token design), `202612210001` (per-student voting progress and clearing failed attempts), `202612220001` (organizers must change their temporary password).
- `src/lib/voting/`: blind-signature token, client protocol, resume of failed submissions, completion token,
  rules, draft store, ballot loader, origin rule.
- `src/app/api/vote/`: `token` (issuance), `ballot` (read), `submit`, `complete` (completion confirmation).
- `src/app/api/admin/elections/[id]/voting/`: staff list of who voted, failed or is in progress, and the guarded clear.
- `src/app/admin/elections/[id]/voting-status-panel.tsx`: the "Voting status" section (Super Admin and organizers).
- `src/app/admin/organizers`, `src/app/admin/organizer-assignments`: organizer accounts, assignments and password reset.
- `src/components/auth/`, `src/app/organizer/layout.tsx`, `src/app/api/auth/change-password`: sign-in layout and the forced new-password window.
- `src/app/vote/review`, `src/app/vote/confirmation`, `src/components/public/vote-now-page.*`: the student screens.
- `tests/voting/` (unit), `tests/e2e/` (live API and browser tests, mocked Vote Now check), `tests/local-stack/` (local stand-in).
- `supabase/tests/`: SQL and concurrency tests for Phases 2 to 9.
- `scripts/generate-election-ballot-key.ts`: creates an election signing key.

## Never commit
`.env.local`, signing keys (`election-key.json`), real student records, `node_modules`, `.next`.
