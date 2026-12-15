# School Voting Phase 8 ONLY patch: Election and Candidate Management

## Status and scope
Adds **new files only** to existing Phases 1-7. The existing Phase 2 database schema already contains elections, positions, candidates and candidate_positions. Phase 8 provides draft election creation/editing, position creation, candidate creation/position assignment, and an initial Super Admin management page. It does not activate voting, student OTP, public candidate publishing or realtime counting.

## Safe installation
1. Back up or commit your current project. Extract ZIP into a **separate** folder.
2. Run from PowerShell in the extracted patch folder:
```powershell
.\INSTALL_PHASE8_SAFE.ps1 -ProjectPath "C:\path\to\your\school-voting"
```
3. The installer stops before copying if any destination already exists. It does not overwrite previous pages, authentication, `.env.local`, `.git`, or migrations.
4. Existing Phase 3 dependencies `@supabase/supabase-js`, `zod`, and `server-only` are required. Run `npm install` only if they are missing.
5. In Supabase SQL Editor, apply **only** `supabase/migrations/202612110007_phase8_election_integrity.sql` once, after earlier migrations. No new Supabase project is needed.
6. Sign in at `/admin/login` and open `/admin/elections`. The existing Phase 4 sidebar is unchanged; add a link to `/admin/elections` manually after reviewing.
7. Run `npm run typecheck`, `npm run lint`, `npm run build`, `npm run dev`. Test draft election creation, date validation, duplicate positions/candidate numbers, candidate-position scope, cross-school access, and unauthorized API requests with fictional data.
8. Review Git changes, commit, push to existing private GitHub repo and verify Vercel development deployment.

## Important limitations
- Phase 7 OTP is incomplete. **Do not enable real elections or voting.**
- Candidate creation inserts the candidate and position links in separate operations; failure cleanup is best effort, **not atomic**. Before production, replace with a transactional Postgres RPC, strict audit logging and concurrency tests.
- The UI currently creates draft elections, positions and candidates. Full election lifecycle (publish/pause/resume/close), approval/disqualification, image uploads, organizer-scoped management, eligibility groups and complete candidate editing remain to be implemented and tested.
- API access is Super Admin only; organizer delegation comes later. SQL service-role access is server-only. This implementation has not been tested with your actual Supabase project.
- Phase 8 UI is functional scaffolding, not a screenshot-verified page.
- No actual integration tests or production build are claimed to have passed.
