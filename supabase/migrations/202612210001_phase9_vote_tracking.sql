-- Phase 9: per-student voting progress, completion confirmation, and clearing of FAILED attempts.
-- Incremental. Apply ONCE, after 202612200001_phase9_remove_option_b.sql, in a disposable project first.
--
-- Privacy model (see docs/PHASE9_PRIVACY_DESIGN.md, "Vote tracking"):
--   * Progress lives on election_eligibility (one row per student per election). It says WHETHER a
--     student received a ballot and WHETHER they confirmed finishing. It never says WHICH ballot.
--   * ballots, ballot_selections and spent_ballot_tokens are NOT touched and gain no student link.
--   * Issuance time is stored rounded DOWN to a 10-minute bucket, so it cannot be matched to a
--     single ballot. Completion stores only a boolean (no time).
--   * A student is FAILED when they received a ballot, never confirmed completion, and 40 minutes
--     have passed since the start of their issuance bucket (30 minutes after the bucket ends).
--
-- Why clearing is guarded: a ballot cannot be tied to a student, so the database cannot prove that a
-- failed student's ballot was not recorded. It CAN compare totals. If accepted ballots equal confirmed
-- completions, no failed student has a recorded ballot, and clearing is provably safe. If the totals
-- differ, a failed student may have voted already, so only a Super Admin may force the clear.

alter table public.election_eligibility
  add column if not exists ballot_issued_bucket timestamptz,
  add column if not exists ballot_completed boolean not null default false,
  add column if not exists ballot_clear_count integer not null default 0;

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'election_eligibility_clear_count_nonneg') then
    alter table public.election_eligibility
      add constraint election_eligibility_clear_count_nonneg check (ballot_clear_count >= 0);
  end if;
end $$;

-- 1. Issuance claim, now also recording the (bucketed) issuance time.
create or replace function public.phase9_claim_ballot_token(p_election uuid, p_student uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  claimed boolean;
begin
  if not public.election_voting_window_open(p_election) then
    return false;
  end if;

  update public.election_eligibility e
     set ballot_token_issued = true,
         ballot_issued_bucket = date_bin('10 minutes', now(), timestamptz '2000-01-01 00:00:00+00'),
         ballot_completed = false
   where e.election_id = p_election
     and e.student_id = p_student
     and e.eligible
     and not e.ballot_token_issued
  returning true into claimed;

  return coalesce(claimed, false);
end;
$$;

-- 2. Completion confirmation (called by the student's browser after the ballot was accepted).
create or replace function public.phase9_complete_ballot(p_election uuid, p_student uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  done boolean;
begin
  update public.election_eligibility e
     set ballot_completed = true
   where e.election_id = p_election
     and e.student_id = p_student
     and e.eligible
     and e.ballot_token_issued
     and not e.ballot_completed
  returning true into done;
  return coalesce(done, false);
end;
$$;

-- 3. Status list for staff. Shows progress only; nothing here refers to a ballot.
create or replace function public.phase9_vote_status(p_election uuid)
returns table (
  student_uuid uuid, student_code text, full_name text, grade text, section text,
  status text, issued_bucket timestamptz, clear_count integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select s.id, s.student_id, s.full_name, s.grade, s.section,
         case
           when e.ballot_completed then 'complete'
           when e.ballot_token_issued
                and (e.ballot_issued_bucket is null
                     or e.ballot_issued_bucket + interval '40 minutes' <= now()) then 'failed'
           when e.ballot_token_issued then 'in_progress'
           else 'not_voted'
         end,
         e.ballot_issued_bucket,
         e.ballot_clear_count
    from public.election_eligibility e
    join public.students s on s.id = e.student_id
   where e.election_id = p_election
     and e.eligible
   order by s.full_name, s.student_id;
$$;

-- 4. Totals and the reconciliation used to decide whether clearing is provably safe.
create or replace function public.phase9_vote_summary(p_election uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  r record;
  b integer;
begin
  select count(*) filter (where status = 'not_voted')   as not_voted,
         count(*) filter (where status = 'in_progress') as in_progress,
         count(*) filter (where status = 'failed')      as failed,
         count(*) filter (where status = 'complete')    as complete,
         count(*)                                       as eligible,
         coalesce(sum(clear_count), 0)                  as clears
    into r
    from public.phase9_vote_status(p_election);

  select count(*) into b from public.ballots where election_id = p_election;

  return jsonb_build_object(
    'eligible', r.eligible,
    'not_voted', r.not_voted,
    'in_progress', r.in_progress,
    'failed', r.failed,
    'complete', r.complete,
    'ballots_accepted', b,
    'times_cleared', r.clears,
    -- positive: more ballots than confirmations (a failed student may have voted).
    -- negative: more confirmations than ballots (a confirmation without a ballot).
    'unconfirmed_ballots', b - r.complete,
    'clear_is_safe', (b = r.complete)
  );
end;
$$;

-- 5. Clear one FAILED student so they can verify and vote again.
--    Returns: cleared | not_found | election_closed | already_complete | not_failed | needs_admin_review
create or replace function public.phase9_clear_failed_ballot(p_election uuid, p_student uuid, p_force boolean)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  st text;
  elig public.election_eligibility%rowtype;
  ballots_n integer;
  confirmed_n integer;
begin
  select e.status into st from public.elections e where e.id = p_election;
  if st is null then return 'not_found'; end if;
  if st not in ('scheduled', 'ongoing', 'paused') then return 'election_closed'; end if;

  select * into elig
    from public.election_eligibility e
   where e.election_id = p_election and e.student_id = p_student and e.eligible
   for update;
  if not found then return 'not_found'; end if;

  if elig.ballot_completed then return 'already_complete'; end if;
  if not elig.ballot_token_issued then return 'not_failed'; end if;
  if elig.ballot_issued_bucket is not null
     and elig.ballot_issued_bucket + interval '40 minutes' > now() then
    return 'not_failed';   -- still in progress
  end if;

  select count(*) into ballots_n from public.ballots where election_id = p_election;
  select count(*) into confirmed_n from public.election_eligibility
   where election_id = p_election and ballot_completed;
  if not coalesce(p_force, false) and ballots_n <> confirmed_n then
    return 'needs_admin_review';
  end if;

  update public.election_eligibility e
     set ballot_token_issued = false,
         ballot_issued_bucket = null,
         ballot_completed = false,
         ballot_clear_count = e.ballot_clear_count + 1
   where e.id = elig.id;
  return 'cleared';
end;
$$;

revoke all on function public.phase9_claim_ballot_token(uuid, uuid) from public, anon, authenticated;
revoke all on function public.phase9_complete_ballot(uuid, uuid) from public, anon, authenticated;
revoke all on function public.phase9_vote_status(uuid) from public, anon, authenticated;
revoke all on function public.phase9_vote_summary(uuid) from public, anon, authenticated;
revoke all on function public.phase9_clear_failed_ballot(uuid, uuid, boolean) from public, anon, authenticated;
grant execute on function public.phase9_claim_ballot_token(uuid, uuid) to service_role;
grant execute on function public.phase9_complete_ballot(uuid, uuid) to service_role;
grant execute on function public.phase9_vote_status(uuid) to service_role;
grant execute on function public.phase9_vote_summary(uuid) to service_role;
grant execute on function public.phase9_clear_failed_ballot(uuid, uuid, boolean) to service_role;
