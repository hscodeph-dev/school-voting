# Phase 2 architecture and trust boundaries

Public UI -> Next.js server endpoints (future) -> Supabase Auth and Postgres. Never expose service-role credentials in client code. Administrative access will be provisioned in Phase 3; no public signup. School-scoped records use foreign keys and RLS. Organizer access requires an active assignment and explicit scope.

## Relationships
- `schools` 1:N `students`, `elections`, `admin_users`, `organizer_users`.
- `elections` 1:N `election_positions`, `candidates`, `election_eligibility`, `organizer_assignments`, `election_statistics`.
- `students` 1:N `election_eligibility`; student IDs unique per school.
- `candidates` N:M `election_positions` via `candidate_positions` with same-election validation trigger.
- `ballots` 1:N `ballot_selections`, with no student or auth UID foreign key.

## Critical privacy caveat
This is **not** an anonymity guarantee. Timestamps, request logs, issuance records, transaction IDs, network metadata, and small-group realtime updates can still correlate voters and selections. Voting tables are deliberately sealed from application roles and have no submission function. Phase 9 must introduce an independently reviewed unlinkable authorization/ballot protocol, transactional double-vote prevention, and privacy-preserving aggregation. No real elections before a privacy/security assessment.

## Security posture
RLS enabled for all public schema tables. Default deny for public, anon and authenticated except narrowly scoped read policies. `service_role` and SQL dashboard owners can bypass RLS; protect and audit these credentials. Sensitive ballot tables have explicit grant revocations. Public content is restricted to published/visible records. Future APIs must independently enforce authorization, input validation, CSRF, rate limits and audit rules.
