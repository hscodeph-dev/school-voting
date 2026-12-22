# Phase 10 backup, restore and reconciliation runbook

Counts are never stored as the source of truth. Accepted ballots (`ballots`, `ballot_selections`) are. Everything published
(`result_aggregate_snapshots`, `result_publications`, `result_notices`) can be rebuilt from them.

## Before an election
1. Supabase Dashboard > Database > Backups: confirm daily backups (Pro plan has point-in-time recovery). Take a manual backup before opening voting.
2. Keep `BALLOT_SIGNING_KEYS` and `CRON_SECRET` in a password manager, never in Git.

## Restore after data loss
1. Restore the backup to a NEW project first. Never restore over production until checked.
2. Run `select count(*) from public.ballots where election_id = '<id>';` and compare with the pre-incident figure.
3. Rebuild the published numbers: delete the stale snapshot, then ask the database to republish:
   `delete from public.result_publications where election_id='<id>'; delete from public.result_aggregate_snapshots where election_id='<id>';`
   `select public.phase10_publish('<id>');` (it still applies every privacy rule).
4. A completed election whose ballots were lost must not be republished. Tell the Super Admin; do not invent numbers.

## Reconciliation check (any time)
```sql
select p.ballots as published_ballots,
       (select count(*) from public.ballots where election_id = p.election_id) as accepted_ballots,
       (select sum(vote_count) from public.result_aggregate_snapshots where election_id = p.election_id) as published_selections,
       (select count(*) from public.ballot_selections where election_id = p.election_id) as accepted_selections
  from public.result_publications p where p.election_id = '<id>';
```
For a FINAL publication the published and accepted columns must be equal. For a batch they may differ only by ballots accepted after it.
