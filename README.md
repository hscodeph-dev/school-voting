# School Voting: Phase 9 Completion Package

Contains ONLY the Phase 9 files. Phases 1 to 8 are not included.

**Status:** Phase 9 is engineering-complete and tested in a sandbox against a local stand-in for
Supabase. It is **not approved for real elections**. Voting is OFF by default
(`PHASE9_VOTING_ENABLED=false`). Independent security and privacy review is still required
(see `docs/PHASE9_PRIVACY_DESIGN.md`).

## Start here
1. `docs/PHASE9_INSTALL.md`: beginner-friendly steps (local, Supabase, GitHub, Vercel).
2. `install-phase9.sh`: safe installer. Run it in preview mode first.
3. `FILE_CHANGE_MANIFEST.md`: every file, whether it is new or modified, and its SHA-256.
4. `docs/PHASE9_TEST_RESULTS.md`: what was run and what passed. Only executed results are listed.
5. `docs/PHASE9_PRIVACY_DESIGN.md`: the protocol, guarantees, residual privacy risks.

## Contents
- `supabase/migrations/202612170010_phase9_anonymous_ballots.sql`: the Phase 9 migration.
- `src/lib/voting/`: blind-signature token, client protocol, rules, draft store, ballot loader, origin rule.
- `src/app/api/vote/`: `token` (issuance), `ballot` (read), `submit` (replaces the 503 stub).
- `src/app/vote/review`, `src/app/vote/confirmation`, `src/components/`: the review and confirmation screens.
- `src/components/public/vote-now-page.*`: the approved page, now showing live data only.
- `tests/voting/` (unit tests), `tests/e2e/` (live API and browser tests), `tests/local-stack/` (local stand-in).
- `supabase/tests/`: SQL and concurrency tests for the database.
- `scripts/generate-election-ballot-key.ts`: creates an election signing key.

## Not included on purpose
`.env.local`, real keys, real student records, `node_modules`, `.next`, `.git`.
