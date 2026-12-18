-- Phase 9 (Option B): one-time hashed voting tokens with no link to students or ballots.
-- Apply after 202612160008_phase9_ballot_safety.sql. Enables NO client-side voting.
--
-- Design summary (for the independent reviewer):
--  * Issuance: after identity confirmation, the server generates a random 256-bit token,
--    keeps ONLY its SHA-256 hash, and returns the plaintext token once to the voter's browser.
--    The student's eligibility is marked consumed at issuance (one token per student).
--  * voting_tokens holds the hash and election only. No student id, no timestamps.
--  * Submission: consumes the token by deleting its hash row and inserts the ballot in the same
--    transaction. The ballot and selections carry no token or student reference.
--  * Residual risk: an administrator with database access could compare issuance and ballot
--    timestamps. Mitigations and residual risk are documented in docs/PHASE9_PRIVACY_REVIEW.md.

-- The Phase 2 placeholder linked eligibility rows to authorizations. It is empty and replaced here.
drop table if exists public.voting_authorizations;

create table public.voting_tokens (
  token_hash text primary key check (length(token_hash) = 64),
  election_id uuid not null references public.elections(id) on delete cascade
);
alter table public.voting_tokens enable row level security;
revoke all on public.voting_tokens from anon, authenticated;

-- Issue one token per eligible, not-yet-consumed student while voting is open.
create or replace function public.issue_voting_token(p_election uuid, p_student uuid, p_token_hash text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare g_id uuid;
begin
  if not public.election_voting_window_open(p_election) then
    raise exception 'voting_closed' using errcode = 'P0001';
  end if;
  select g.id into g_id from public.election_eligibility g
   where g.election_id = p_election and g.student_id = p_student and g.eligible and not g.consumed
   for update;
  if g_id is null then
    raise exception 'not_eligible' using errcode = 'P0001';
  end if;
  update public.election_eligibility set consumed = true where id = g_id;
  insert into public.voting_tokens(token_hash, election_id) values (p_token_hash, p_election);
  return true;
end $$;

-- Submit a ballot with a one-time token. Everything happens in one transaction.
-- p_selections: [{"position_id":"<uuid>","candidate_id":"<uuid>"}, ...]
create or replace function public.submit_ballot(p_token_hash text, p_selections jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_election uuid; v_ballot uuid; r record; v_n int; v_d int;
begin
  if p_selections is null or jsonb_typeof(p_selections) <> 'array' then
    raise exception 'invalid_selections' using errcode = 'P0001';
  end if;

  select t.election_id into v_election from public.voting_tokens t
   where t.token_hash = p_token_hash for update;
  if v_election is null then
    raise exception 'invalid_token' using errcode = 'P0001';
  end if;
  if not public.election_voting_window_open(v_election) then
    raise exception 'voting_closed' using errcode = 'P0001';
  end if;

  -- Every selection must reference a position of this election.
  if exists (select 1 from jsonb_array_elements(p_selections) s
              where not exists (select 1 from public.election_positions p
                                 where p.id = (s->>'position_id')::uuid and p.election_id = v_election)) then
    raise exception 'invalid_selection' using errcode = 'P0001';
  end if;

  -- Every selection must be an approved candidate officially assigned to that position.
  if exists (select 1 from jsonb_array_elements(p_selections) s
              where not exists (select 1 from public.candidate_positions cp
                                  join public.candidates c on c.id = cp.candidate_id and c.election_id = cp.election_id
                                 where cp.election_id = v_election
                                   and cp.candidate_id = (s->>'candidate_id')::uuid
                                   and cp.position_id = (s->>'position_id')::uuid
                                   and c.approval_status = 'approved')) then
    raise exception 'invalid_selection' using errcode = 'P0001';
  end if;

  -- Per-position rules: min/max count, no duplicate candidate, abstention rules.
  for r in select p.id, p.min_selections, p.max_selections, p.allow_abstain
             from public.election_positions p where p.election_id = v_election loop
    select count(*), count(distinct s->>'candidate_id') into v_n, v_d
      from jsonb_array_elements(p_selections) s where s->>'position_id' = r.id::text;
    if v_n <> v_d then raise exception 'duplicate_selection' using errcode = 'P0001'; end if;
    if v_n < r.min_selections or v_n > r.max_selections then
      raise exception 'invalid_selection_count' using errcode = 'P0001';
    end if;
    if v_n = 0 and not r.allow_abstain then
      raise exception 'selection_required' using errcode = 'P0001';
    end if;
  end loop;

  insert into public.ballots(election_id) values (v_election) returning id into v_ballot;
  insert into public.ballot_selections(ballot_id, election_id, candidate_id, position_id)
    select v_ballot, v_election, (s->>'candidate_id')::uuid, (s->>'position_id')::uuid
      from jsonb_array_elements(p_selections) s;

  -- Single use: the token row is removed, so a replay finds nothing.
  delete from public.voting_tokens where token_hash = p_token_hash;
  return v_ballot;
end $$;

revoke all on function public.issue_voting_token(uuid, uuid, text) from public, anon, authenticated;
revoke all on function public.submit_ballot(text, jsonb) from public, anon, authenticated;
grant execute on function public.issue_voting_token(uuid, uuid, text) to service_role;
grant execute on function public.submit_ballot(text, jsonb) to service_role;
