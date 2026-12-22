-- Phase 10: aggregate counting and privacy-gated publication. Apply ONCE, after
-- 202612160009_phase10_aggregate_foundation.sql and all Phase 9 migrations. Disposable project first.
--
-- Counts are derived from accepted (committed) ballots at publication time. No per-ballot counters,
-- triggers or timestamps exist, so a ballot cannot be counted twice and counts cannot drift.
do $$ begin
  if to_regclass('public.result_publication_settings') is null then
    raise exception 'Apply 202612160009_phase10_aggregate_foundation.sql first';
  end if;
end $$;

create table public.result_publications (
  election_id  uuid primary key references public.elections(id),
  version      integer not null,
  ballots      integer not null,
  eligible     integer not null,
  answered     jsonb not null,   -- position_id -> ballots with at least one choice
  is_final     boolean not null,
  published_at timestamptz not null default now()
);
alter table public.result_publications enable row level security;
revoke all on public.result_publications from public, anon, authenticated;

-- The ONLY browser-readable Phase 10 table: "election X has a new publication". No counts.
create table public.result_notices (
  election_id uuid primary key references public.elections(id),
  version     integer not null
);
alter table public.result_notices enable row level security;
revoke all on public.result_notices from public, anon, authenticated;
grant select on public.result_notices to anon, authenticated;
create policy result_notices_read on public.result_notices for select to anon, authenticated using (true);
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.result_notices;
  end if;
end $$;

create or replace function public.phase10_publish(p_election uuid, p_force boolean default false)
returns text language plpgsql security definer set search_path = '' as $$
declare
  e public.elections%rowtype;
  s public.result_publication_settings%rowtype;
  p public.result_publications%rowtype;
  final boolean; n integer; delta integer; v integer;
  attempt integer;
begin
  -- Pass 1 is a lock-free check; pass 2 repeats it holding the election row lock, which waits for
  -- in-flight submissions (they hold FOR SHARE) so the snapshot is consistent.
  for attempt in 1..2 loop
    if attempt = 1 then
      select * into e from public.elections where id = p_election;
    else
      select * into e from public.elections where id = p_election for update;
    end if;
    if not found then return 'not_found'; end if;
    select * into s from public.result_publication_settings where election_id = p_election;
    if not found or not s.publish_candidate_totals then return 'disabled'; end if;
    if e.results_visibility = 'hidden' or e.status = 'cancelled' then return 'hidden'; end if;
    final := e.status in ('completed', 'archived');
    if not final and not (e.results_visibility = 'public' and e.status in ('ongoing', 'paused')) then
      return 'not_due';
    end if;
    if s.publish_after is not null and now() < s.publish_after then return 'not_due'; end if;

    select * into p from public.result_publications where election_id = p_election;
    if p.is_final then return 'unchanged'; end if;
    select count(*) into n from public.ballots where election_id = p_election;
    if n < s.minimum_cohort_size then return 'below_threshold'; end if;
    delta := n - coalesce(p.ballots, 0);
    if not final and delta < s.minimum_cohort_size then return 'waiting_for_batch'; end if;
    -- A final count that differs from the last batch by a few ballots would expose those few.
    if final and p.ballots is not null and delta > 0 and delta < s.minimum_cohort_size
       and not coalesce(p_force, false) then
      return 'needs_admin_review';
    end if;
  end loop;

  v := coalesce(p.version, 0) + 1;
  delete from public.result_aggregate_snapshots where election_id = p_election;
  insert into public.result_aggregate_snapshots(election_id, position_id, candidate_id, vote_count, published_at)
  select p_election, cp.position_id, c.id, count(bs.id), now()
    from public.candidates c
    join public.candidate_positions cp on cp.candidate_id = c.id and cp.election_id = c.election_id
    left join public.ballot_selections bs
      on bs.candidate_id = c.id and bs.position_id = cp.position_id and bs.election_id = p_election
   where c.election_id = p_election
   group by cp.position_id, c.id, c.approval_status
  having c.approval_status = 'approved' or count(bs.id) > 0;

  insert into public.result_publications as r (election_id, version, ballots, eligible, answered, is_final, published_at)
  values (p_election, v, n,
    (select count(*) from public.election_eligibility where election_id = p_election and eligible),
    (select coalesce(jsonb_object_agg(position_id, c), '{}'::jsonb) from
       (select position_id, count(distinct ballot_id) c from public.ballot_selections
         where election_id = p_election group by position_id) x),
    final, now())
  on conflict (election_id) do update set version = excluded.version, ballots = excluded.ballots,
    eligible = excluded.eligible, answered = excluded.answered, is_final = excluded.is_final,
    published_at = excluded.published_at;

  insert into public.result_notices(election_id, version) values (p_election, v)
  on conflict (election_id) do update set version = excluded.version;

  insert into public.audit_logs(school_id, action, target_type, target_id, metadata)
  values (e.school_id, 'results.published', 'election', p_election,
          jsonb_build_object('version', v, 'final', final, 'forced', coalesce(p_force, false)));
  return 'published';
end $$;

-- The only way to read a snapshot. Re-checks settings, so turning publication off hides it at once.
create or replace function public.phase10_read(p_election uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'version', r.version, 'ballots', r.ballots, 'eligible', r.eligible, 'isFinal', r.is_final,
    'publishedAt', r.published_at,
    'positions', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', ep.id, 'title', ep.title, 'maxSelections', ep.max_selections,
        'answered', coalesce((r.answered->>ep.id::text)::int, 0),
        'candidates', coalesce((
          select jsonb_agg(jsonb_build_object('id', c.id, 'name', c.full_name, 'party', c.party,
                 'votes', a.vote_count) order by a.vote_count desc, c.candidate_number)
            from public.result_aggregate_snapshots a join public.candidates c on c.id = a.candidate_id
           where a.election_id = p_election and a.position_id = ep.id), '[]'::jsonb)
      ) order by ep.sort_order, ep.title)
      from public.election_positions ep where ep.election_id = p_election), '[]'::jsonb))
  from public.result_publications r
  join public.elections e on e.id = r.election_id
  join public.result_publication_settings s on s.election_id = r.election_id
  where r.election_id = p_election and s.publish_candidate_totals
    and e.status <> 'cancelled'
    and (e.results_visibility = 'public' or (e.results_visibility in ('delayed','final_only') and r.is_final))
    and (s.publish_after is null or now() >= s.publish_after)
$$;

-- Staff participation numbers (no candidate information).
create or replace function public.phase10_turnout(p_election uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'eligible', (select count(*) from public.election_eligibility where election_id = p_election and eligible),
    'voted',    (select count(*) from public.ballots where election_id = p_election))
$$;

revoke all on function public.phase10_publish(uuid, boolean) from public, anon, authenticated;
revoke all on function public.phase10_read(uuid) from public, anon, authenticated;
revoke all on function public.phase10_turnout(uuid) from public, anon, authenticated;
grant execute on function public.phase10_publish(uuid, boolean) to service_role;
grant execute on function public.phase10_read(uuid) to service_role;
grant execute on function public.phase10_turnout(uuid) to service_role;
