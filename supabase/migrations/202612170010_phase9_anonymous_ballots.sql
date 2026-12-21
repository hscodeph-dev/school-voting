-- Phase 9: anonymous voting foundation (option B: blind-signed one-time tokens).
-- Incremental. Apply ONCE, after 202612160008_phase9_ballot_safety.sql, in a disposable project first.
-- Never run the tests in supabase/tests against a production project.
--
-- Design summary (see docs/PHASE9_PRIVACY_DESIGN.md):
--   * Issuance: the server verifies the Phase 7 verified student session, then calls
--     phase9_claim_ballot_token(). That flags the student as "token issued" for ONE election.
--     The server signs only a BLINDED value; it never sees the token and stores nothing linking
--     the student to the token.
--   * Submission: the server verifies the RSA blind signature against the election public key,
--     then calls phase9_submit_ballot(). One transaction: lock the election, validate the whole
--     ballot, record the spent token key (globally unique), insert the anonymous ballot and its
--     selections. Any failure rolls back everything.
--   * ballots, ballot_selections and spent_ballot_tokens carry NO student, auth user, session,
--     IP, request or timestamp columns.

-- 1. Issuance flag on eligibility (NOT the Phase 7 "consumed" flag, which means "already voted"
--    in the Phase 7 flows and is left untouched).
alter table public.election_eligibility
  add column if not exists ballot_token_issued boolean not null default false;

-- 2. Spent token keys. key = SHA-256 of the unblinded 32-byte token. Globally unique, so a token
--    cannot be replayed in this or any other election. No timestamp, no student reference.
create table if not exists public.spent_ballot_tokens (
  token_key   bytea primary key check (octet_length(token_key) = 32),
  election_id uuid not null references public.elections(id)
);
alter table public.spent_ballot_tokens enable row level security;
revoke all on public.spent_ballot_tokens from public, anon, authenticated, service_role;

-- 3. Issuance claim. Atomic: at most one row can flip ballot_token_issued per student/election.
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
     set ballot_token_issued = true
   where e.election_id = p_election
     and e.student_id = p_student
     and e.eligible
     and not e.ballot_token_issued
  returning true into claimed;

  return coalesce(claimed, false);
end;
$$;

-- 4. Atomic ballot submission.
--    p_selections: jsonb array of {"position_id": "<uuid>", "candidate_ids": ["<uuid>", ...]}.
--    Positions omitted from the array are treated as blank (abstention or skipped optional).
--    Rules:
--      * blank (0 candidates) is allowed only if min_selections = 0 (optional) OR allow_abstain = true;
--      * otherwise the count must be between min_selections and max_selections;
--      * every candidate must be approved, belong to this election and be assigned to that position;
--      * no duplicate candidate within a position, no duplicate position entries, no unknown positions.
create or replace function public.phase9_submit_ballot(
  p_election uuid,
  p_token_key bytea,
  p_selections jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  pos         record;
  picked      uuid[];
  n           int;
  matched     int;
  new_ballot  uuid := gen_random_uuid();
  cid         uuid;
begin
  if p_token_key is null or octet_length(p_token_key) <> 32 then
    raise exception 'invalid_token' using errcode = 'P0001';
  end if;
  if p_selections is null or jsonb_typeof(p_selections) <> 'array' then
    raise exception 'invalid_selections' using errcode = 'P0001';
  end if;

  -- Serialize against status changes: a concurrent close/pause must wait for this transaction.
  perform 1 from public.elections e where e.id = p_election for share;
  if not public.election_voting_window_open(p_election) then
    raise exception 'voting_closed' using errcode = 'P0001';
  end if;

  -- Shape checks on the submitted entries.
  if exists (
    select 1 from jsonb_array_elements(p_selections) s
     where jsonb_typeof(s) <> 'object'
        or jsonb_typeof(s->'position_id') <> 'string'
        or jsonb_typeof(s->'candidate_ids') <> 'array'
  ) then
    raise exception 'invalid_selections' using errcode = 'P0001';
  end if;

  if (select count(*) from jsonb_array_elements(p_selections))
     <> (select count(distinct s->>'position_id') from jsonb_array_elements(p_selections) s) then
    raise exception 'duplicate_position' using errcode = 'P0001';
  end if;

  if exists (
    select 1 from jsonb_array_elements(p_selections) s
     where not exists (
       select 1 from public.election_positions p
        where p.id::text = s->>'position_id' and p.election_id = p_election)
  ) then
    raise exception 'invalid_position' using errcode = 'P0001';
  end if;

  -- Per-position rules.
  for pos in
    select p.id, p.min_selections, p.max_selections, p.allow_abstain
      from public.election_positions p
     where p.election_id = p_election
  loop
    picked := array(
      select (x)::uuid
        from jsonb_array_elements(p_selections) s
        cross join lateral jsonb_array_elements_text(s->'candidate_ids') x
       where s->>'position_id' = pos.id::text
    );
    n := coalesce(cardinality(picked), 0);

    if n <> (select count(distinct x) from unnest(picked) x) then
      raise exception 'duplicate_candidate' using errcode = 'P0001';
    end if;

    if n = 0 then
      if pos.min_selections > 0 and not pos.allow_abstain then
        raise exception 'required_position' using errcode = 'P0001';
      end if;
    else
      if n > pos.max_selections then
        raise exception 'too_many_selections' using errcode = 'P0001';
      end if;
      if n < pos.min_selections then
        raise exception 'too_few_selections' using errcode = 'P0001';
      end if;

      select count(*) into matched
        from public.candidates c
        join public.candidate_positions cp
          on cp.candidate_id = c.id and cp.election_id = c.election_id
       where c.id = any(picked)
         and c.election_id = p_election
         and c.approval_status = 'approved'
         and cp.position_id = pos.id;

      if matched <> n then
        raise exception 'invalid_candidate' using errcode = 'P0001';
      end if;
    end if;
  end loop;

  -- Spend the token. The unique primary key makes replay and concurrent reuse fail atomically.
  begin
    insert into public.spent_ballot_tokens(token_key, election_id)
    values (p_token_key, p_election);
  exception when unique_violation then
    raise exception 'token_spent' using errcode = 'P0001';
  end;

  -- Record the anonymous ballot and its selections.
  insert into public.ballots(id, election_id) values (new_ballot, p_election);

  for pos in
    select s->>'position_id' as position_id, s->'candidate_ids' as ids
      from jsonb_array_elements(p_selections) s
  loop
    for cid in select (x)::uuid from jsonb_array_elements_text(pos.ids) x loop
      insert into public.ballot_selections(ballot_id, election_id, candidate_id, position_id)
      values (new_ballot, p_election, cid, pos.position_id::uuid);
    end loop;
  end loop;
end;
$$;

-- 5. Privileges: server-side only. Public, anon and authenticated clients get NOTHING.
revoke all on function public.phase9_claim_ballot_token(uuid, uuid) from public, anon, authenticated;
revoke all on function public.phase9_submit_ballot(uuid, bytea, jsonb) from public, anon, authenticated;
grant execute on function public.phase9_claim_ballot_token(uuid, uuid) to service_role;
grant execute on function public.phase9_submit_ballot(uuid, bytea, jsonb) to service_role;
