# Phase 10 security notes

## Design
- **Counting is derived, not incremented.** Totals are computed from committed `ballots` / `ballot_selections` inside a transaction holding the election row lock. There are no counters, triggers or per-ballot timestamps, so no double counting, no counting before commit, and no drift. Phase 9 submission is unchanged.
- **Nothing is public by default.** Publication needs the server flag `PHASE10_RESULTS_ENABLED=true` AND a per-election setting AND an election visibility that allows it. Turning any of them off hides results immediately.
- **Privacy rules (database-enforced):** minimum 20 ballots; mid-election batches only when 20 new ballots arrived; a final count that differs from the last batch by 1-19 ballots is held and needs a Super Admin approval (audited); hidden/cancelled elections never publish.
- **Staff see aggregates only, from the same published snapshot.** Live candidate totals are never shown to staff, because combining them with the "who voted" list could reveal choices.
- **Realtime carries only `result_notices` (election id + version).** Ballot tables are never in the Realtime publication. Public pages re-read `/api/results` after a notice.
- **Public turnout** comes only from published results. Earlier code read `election_statistics.voted_count` directly on phones and the home page; that path now returns nothing.

## Access control
- Browsers have no privileges on any Phase 10 table except `select` on `result_notices`. All Phase 10 functions are executable only by `service_role` (server).
- Staff API: session guard, same-origin check on writes, election must belong to the caller's school, and `can_manage_election(caller, election, 'stats')` must be true (admin of that school, or an active organizer with an active assignment to that election). Settings changes are Super Admin only, validated with Zod (cohort 20-100000, ISO date), and audit-logged.
- Cron route: constant-time comparison with `CRON_SECRET` (16+ characters), inert while publication is off, returns only counts.
- Public API: UUID validation, rate limit (60/min per IP per instance), 10 s shared cache, generic errors.
- No service-role key is sent to browsers. No raw SQL is built from input.

## Residual risks (read before enabling)
1. Phase 9 has had no independent privacy review. **Do not enable on a real election before that.**
2. A cohort threshold does not guarantee anonymity: a unanimous small group reveals its choice. Raise the cohort size for small schools.
3. The in-app rate limiter is per server instance; add a platform firewall rule.
4. Staff with database access can still read ballots; protect service credentials and keep audit logs.
5. Final-count override by a Super Admin reveals the last few ballots as a group (by design, audited).
