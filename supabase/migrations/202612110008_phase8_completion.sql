-- Phase 8 completion: election lifecycle, positions, candidates, eligibility rules,
-- organizer permissions, private photo storage and public read grants.
--
-- Run ONCE in the Supabase SQL Editor, after 202612110007_phase8_election_integrity.sql.
-- Incremental: no table is dropped or recreated, no earlier RLS policy is weakened.
-- Every write goes through a SECURITY DEFINER function that re-checks the caller's
-- permission INSIDE the database, so a bug in the web layer cannot bypass authorization.

-- ===========================================================================
-- 1. New columns and constraints
-- ===========================================================================
alter table public.elections
  add column if not exists banner_path      text,
  add column if not exists voting_rules     jsonb,
  add column if not exists eligibility_rule jsonb,
  add column if not exists published_at     timestamptz,
  add column if not exists status_changed_at timestamptz,
  add column if not exists updated_at       timestamptz not null default now();

-- NOT VALID: enforced for every new/changed row, existing rows are not re-checked.
alter table public.elections
  add constraint elections_category_chk
    check (category in ('student_council','classroom','grade_level','club','organization','custom')) not valid,
  add constraint elections_voting_rules_chk
    check (voting_rules is null or jsonb_typeof(voting_rules) = 'object'),
  add constraint elections_eligibility_rule_chk
    check (eligibility_rule is null or jsonb_typeof(eligibility_rule) = 'object');

alter table public.candidates
  add column if not exists achievements  text[] not null default '{}',
  add column if not exists status_reason text,
  add column if not exists updated_at    timestamptz not null default now();
alter table public.candidates
  add constraint candidates_number_chk       check (candidate_number > 0) not valid,
  add constraint candidates_achievements_chk check (coalesce(array_length(achievements, 1), 0) <= 20);

-- ===========================================================================
-- 2. Internal helpers (owner-only; the definer functions below call them)
-- ===========================================================================
create or replace function public._txt(p jsonb, k text, minlen int, maxlen int, req boolean default false)
returns text language plpgsql immutable set search_path = '' as $$
declare v text;
begin
  if p is null or not (p ? k) or jsonb_typeof(p -> k) = 'null' then
    if req then raise exception 'ERR:invalid_%', k; end if;
    return null;
  end if;
  if jsonb_typeof(p -> k) <> 'string' then raise exception 'ERR:invalid_%', k; end if;
  v := btrim(p ->> k);
  if char_length(v) < minlen or char_length(v) > maxlen then raise exception 'ERR:invalid_%', k; end if;
  return v;
end $$;

create or replace function public._int(p jsonb, k text, lo int, hi int, req boolean default false)
returns int language plpgsql immutable set search_path = '' as $$
declare v numeric;
begin
  if p is null or not (p ? k) or jsonb_typeof(p -> k) = 'null' then
    if req then raise exception 'ERR:invalid_%', k; end if;
    return null;
  end if;
  if jsonb_typeof(p -> k) <> 'number' then raise exception 'ERR:invalid_%', k; end if;
  v := (p ->> k)::numeric;
  if v <> trunc(v) or v < lo or v > hi then raise exception 'ERR:invalid_%', k; end if;
  return v::int;
end $$;

create or replace function public._ts(p jsonb, k text, req boolean default false)
returns timestamptz language plpgsql immutable set search_path = '' as $$
begin
  if p is null or not (p ? k) or jsonb_typeof(p -> k) = 'null' then
    if req then raise exception 'ERR:invalid_%', k; end if;
    return null;
  end if;
  if jsonb_typeof(p -> k) <> 'string' then raise exception 'ERR:invalid_%', k; end if;
  return (p ->> k)::timestamptz;
exception when others then
  raise exception 'ERR:invalid_%', k;
end $$;

create or replace function public._audit(p_school uuid, p_actor uuid, p_action text, p_type text, p_target uuid, p_meta jsonb)
returns void language plpgsql security definer set search_path = '' as $$
begin
  insert into public.audit_logs(school_id, actor_id, action, target_type, target_id, metadata)
  values (p_school, p_actor, p_action, p_type, p_target, coalesce(p_meta, '{}'::jsonb));
end $$;

-- ===========================================================================
-- 3. Authorization (single source of truth, evaluated inside the database)
-- ===========================================================================
create or replace function public.staff_scope(p_actor uuid, p_election uuid)
returns table(kind text, school uuid, can_edit boolean, can_candidates boolean, can_students boolean)
language sql stable security definer set search_path = '' as $$
  select 'admin'::text, e.school_id, true, true, true
    from public.elections e
    join public.admin_users a on a.school_id = e.school_id
   where e.id = p_election and a.id = p_actor and a.active
  union all
  select 'organizer'::text, e.school_id,
         coalesce((select rp.enabled from public.role_permissions rp
                    where rp.school_id = e.school_id and rp.role_name = 'organizer'
                      and rp.permission_key = 'elections.edit'), false),
         oa.can_manage_candidates, oa.can_manage_students
    from public.elections e
    join public.organizer_assignments oa on oa.election_id = e.id and oa.active
    join public.organizer_users ou on ou.id = oa.organizer_id and ou.active and ou.school_id = e.school_id
   where e.id = p_election and ou.id = p_actor
$$;

-- Actions: view | stats | edit | candidates | students | lifecycle | eligibility
-- Organizers can never run lifecycle or eligibility-rule changes; they cannot grant themselves anything.
create or replace function public.can_manage_election(p_actor uuid, p_election uuid, p_action text)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(bool_or(case p_action
           when 'view'        then true
           when 'stats'       then true
           when 'edit'        then s.can_edit
           when 'candidates'  then s.can_candidates
           when 'students'    then s.can_students
           when 'lifecycle'   then s.kind = 'admin'
           when 'eligibility' then s.kind = 'admin'
           else false end), false)
    from public.staff_scope(p_actor, p_election) s
$$;

create or replace function public._require(p_actor uuid, p_election uuid, p_action text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_actor is null or not public.can_manage_election(p_actor, p_election, p_action) then
    raise exception 'ERR:forbidden';
  end if;
end $$;

-- ===========================================================================
-- 4. Lifecycle rules
-- ===========================================================================
create or replace function public.election_transition_allowed(p_from text, p_to text)
returns boolean language sql immutable set search_path = '' as $$
  select (p_from, p_to) in (
    ('draft','scheduled'), ('scheduled','ongoing'), ('ongoing','paused'), ('paused','ongoing'),
    ('ongoing','completed'), ('draft','cancelled'), ('scheduled','cancelled'), ('paused','cancelled'),
    ('completed','archived'), ('cancelled','archived'))
$$;

-- Used by Phase 9 before accepting any ballot: status AND time window must both allow voting.
create or replace function public.election_voting_window_open(p_election uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.elections e
                 where e.id = p_election and e.status = 'ongoing'
                   and (e.starts_at is null or e.starts_at <= now())
                   and (e.ends_at   is null or e.ends_at   >  now()))
$$;

-- Database-level guard: status can ONLY change through change_election_status().
create or replace function public.guard_election_status() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.status is distinct from old.status then
    if coalesce(current_setting('app.status_change', true), '') <> '1' then
      raise exception 'ERR:status_change_requires_workflow';
    end if;
    if not public.election_transition_allowed(old.status, new.status) then
      raise exception 'ERR:invalid_transition';
    end if;
  end if;
  return new;
end $$;
create trigger trg_guard_election_status before update on public.elections
  for each row execute function public.guard_election_status();

-- Structure (positions / candidate assignments) is frozen once an election is running.
create or replace function public.guard_election_structure() returns trigger
language plpgsql set search_path = '' as $$
declare eid uuid; st text;
begin
  eid := coalesce(new.election_id, old.election_id);
  select status into st from public.elections where id = eid;
  if st is not null and st not in ('draft','scheduled') then raise exception 'ERR:election_locked'; end if;
  return coalesce(new, old);
end $$;
create trigger trg_positions_locked before insert or update or delete on public.election_positions
  for each row execute function public.guard_election_structure();
create trigger trg_candidate_positions_locked before insert or delete on public.candidate_positions
  for each row execute function public.guard_election_structure();
create trigger trg_candidates_insert_locked before insert on public.candidates
  for each row execute function public.guard_election_structure();

-- ===========================================================================
-- 5. Publish checklist
-- ===========================================================================
create or replace function public.publish_problems(p_election uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare e public.elections%rowtype; r jsonb := '[]'::jsonb; n int; pos record;
begin
  select * into e from public.elections where id = p_election;
  if not found then return jsonb_build_array(jsonb_build_object('code','not_found','message','Election not found.')); end if;

  if e.title is null or char_length(btrim(e.title)) < 3 then
    r := r || jsonb_build_object('code','title','message','Election name is required (at least 3 characters).'); end if;
  if e.description is null or char_length(btrim(e.description)) < 10 then
    r := r || jsonb_build_object('code','description','message','Add a description (at least 10 characters).'); end if;
  if e.starts_at is null or e.ends_at is null then
    r := r || jsonb_build_object('code','dates','message','Start and end dates are required.');
  elsif e.ends_at <= e.starts_at then
    r := r || jsonb_build_object('code','dates','message','End date must be after the start date.');
  elsif e.ends_at <= now() then
    r := r || jsonb_build_object('code','dates','message','End date must be in the future.'); end if;

  select count(*) into n from public.election_positions where election_id = p_election;
  if n = 0 then r := r || jsonb_build_object('code','positions','message','Add at least one position.'); end if;

  if e.voting_rules is null then
    r := r || jsonb_build_object('code','voting_rules','message','Voting rules have not been configured.'); end if;
  if e.results_visibility not in ('hidden','delayed','public','final_only') then
    r := r || jsonb_build_object('code','results_visibility','message','Result visibility is not configured.'); end if;

  select count(*) into n from public.candidates where election_id = p_election and approval_status <> 'archived';
  if n = 0 then r := r || jsonb_build_object('code','candidates','message','Register at least one candidate.'); end if;
  select count(*) into n from public.candidates where election_id = p_election and approval_status = 'pending';
  if n > 0 then r := r || jsonb_build_object('code','pending_candidates',
        'message', n || ' candidate(s) are still pending approval. Approve or disqualify them first.'); end if;

  for pos in
    select p.id, p.title, p.min_selections, p.max_selections, p.allow_abstain,
           (select count(*) from public.candidate_positions cp join public.candidates c on c.id = cp.candidate_id
             where cp.position_id = p.id and c.approval_status = 'approved') as approved
      from public.election_positions p where p.election_id = p_election
  loop
    if pos.approved = 0 then
      r := r || jsonb_build_object('code','position_without_candidates','message','Position "' || pos.title || '" has no approved candidate.');
    elsif pos.min_selections >= 1 and pos.approved < pos.min_selections and not pos.allow_abstain then
      r := r || jsonb_build_object('code','position_invalid_rules','message','Position "' || pos.title || '" requires ' || pos.min_selections || ' selection(s) but has only ' || pos.approved || ' approved candidate(s).');
    end if;
  end loop;

  if e.eligibility_rule is null then
    r := r || jsonb_build_object('code','eligibility_rule','message','Eligible student groups have not been configured.');
  else
    select count(*) into n from public.election_eligibility where election_id = p_election and eligible;
    if n = 0 then r := r || jsonb_build_object('code','no_eligible_students','message','No eligible students. Apply the eligibility rule or add students.'); end if;
  end if;

  if coalesce(e.voting_rules ->> 'require_organizer', 'false') = 'true' then
    select count(*) into n from public.organizer_assignments where election_id = p_election and active;
    if n = 0 then r := r || jsonb_build_object('code','organizers','message','This election requires at least one assigned organizer.'); end if;
  end if;
  return r;
end $$;

-- ===========================================================================
-- 6. Elections
-- ===========================================================================
create or replace function public.create_election(p_actor uuid, p_school uuid, p_data jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_title text; v_cat text; v_start timestamptz; v_end timestamptz;
begin
  if p_actor is null or not exists(select 1 from public.admin_users a where a.id = p_actor and a.school_id = p_school and a.active) then
    raise exception 'ERR:forbidden'; end if;
  v_title := public._txt(p_data, 'title', 3, 160, true);
  v_cat   := coalesce(public._txt(p_data, 'category', 3, 40), 'custom');
  if v_cat not in ('student_council','classroom','grade_level','club','organization','custom') then raise exception 'ERR:invalid_category'; end if;
  v_start := public._ts(p_data, 'starts_at', true);
  v_end   := public._ts(p_data, 'ends_at', true);
  if v_end <= v_start then raise exception 'ERR:invalid_dates'; end if;
  if v_end <= now()    then raise exception 'ERR:end_in_past'; end if;
  insert into public.elections(school_id, title, description, category, school_year, starts_at, ends_at, status, results_visibility)
  values (p_school, v_title, coalesce(public._txt(p_data,'description',0,3000), ''), v_cat,
          coalesce(public._txt(p_data,'school_year',0,40), ''), v_start, v_end, 'draft', 'hidden')
  returning id into v_id;
  perform public._audit(p_school, p_actor, 'election.created', 'election', v_id, jsonb_build_object('title', v_title));
  return v_id;
end $$;

create or replace function public.update_election(p_actor uuid, p_election uuid, p_data jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare e public.elections%rowtype; k text; allowed text[]; changed text[] := '{}';
  v_title text; v_desc text; v_cat text; v_year text; v_start timestamptz; v_end timestamptz; v_vis text; v_rules jsonb; v_banner text;
begin
  perform public._require(p_actor, p_election, 'edit');
  select * into e from public.elections where id = p_election for update;
  if not found then raise exception 'ERR:not_found'; end if;
  allowed := case e.status
    when 'draft'     then array['title','description','category','school_year','starts_at','ends_at','results_visibility','voting_rules','banner_path']
    when 'scheduled' then array['title','description','school_year','starts_at','ends_at','results_visibility','voting_rules','banner_path']
    when 'ongoing'   then array['description','ends_at','results_visibility','banner_path']
    when 'paused'    then array['description','ends_at','results_visibility','banner_path']
    else array[]::text[] end;
  if cardinality(allowed) = 0 then raise exception 'ERR:election_locked'; end if;
  for k in select jsonb_object_keys(p_data) loop
    if not (k = any(allowed)) then raise exception 'ERR:field_locked:%', k; end if;
    changed := changed || k;
  end loop;
  if cardinality(changed) = 0 then raise exception 'ERR:nothing_to_update'; end if;

  v_title  := case when p_data ? 'title'       then public._txt(p_data,'title',3,160,true) else e.title end;
  v_desc   := case when p_data ? 'description' then coalesce(public._txt(p_data,'description',0,3000),'') else e.description end;
  v_cat    := case when p_data ? 'category'    then public._txt(p_data,'category',3,40,true) else e.category end;
  v_year   := case when p_data ? 'school_year' then coalesce(public._txt(p_data,'school_year',0,40),'') else e.school_year end;
  v_start  := case when p_data ? 'starts_at'   then public._ts(p_data,'starts_at',true) else e.starts_at end;
  v_end    := case when p_data ? 'ends_at'     then public._ts(p_data,'ends_at',true) else e.ends_at end;
  v_vis    := case when p_data ? 'results_visibility' then public._txt(p_data,'results_visibility',3,20,true) else e.results_visibility end;
  v_rules  := case when p_data ? 'voting_rules' then p_data -> 'voting_rules' else e.voting_rules end;
  v_banner := case when p_data ? 'banner_path' then public._txt(p_data,'banner_path',0,300) else e.banner_path end;

  if v_cat not in ('student_council','classroom','grade_level','club','organization','custom') then raise exception 'ERR:invalid_category'; end if;
  if v_vis not in ('hidden','delayed','public','final_only') then raise exception 'ERR:invalid_results_visibility'; end if;
  if v_end <= v_start then raise exception 'ERR:invalid_dates'; end if;
  if e.status in ('draft','scheduled') and v_end <= now() then raise exception 'ERR:end_in_past'; end if;
  if e.status in ('ongoing','paused') and p_data ? 'ends_at' and v_end <= now() then raise exception 'ERR:end_in_past'; end if;
  if e.status in ('ongoing','paused') and v_end < e.ends_at then raise exception 'ERR:cannot_shorten_running_election'; end if;
  if v_rules is not null then
    if jsonb_typeof(v_rules) <> 'object' then raise exception 'ERR:invalid_voting_rules'; end if;
    if exists(select 1 from jsonb_each(v_rules) j where jsonb_typeof(j.value) <> 'boolean') then raise exception 'ERR:invalid_voting_rules'; end if;
  end if;
  if v_banner is not null and v_banner <> '' and v_banner !~ ('^banners/' || p_election::text || '/[0-9a-f-]{36}\.(jpg|png|webp)$') then
    raise exception 'ERR:invalid_banner_path'; end if;

  update public.elections set title = v_title, description = v_desc, category = v_cat, school_year = v_year,
         starts_at = v_start, ends_at = v_end, results_visibility = v_vis, voting_rules = v_rules,
         banner_path = nullif(v_banner, ''), updated_at = now()
   where id = p_election;
  perform public._audit(e.school_id, p_actor, 'election.updated', 'election', p_election,
          jsonb_build_object('fields', to_jsonb(changed), 'status', e.status));
end $$;

create or replace function public.change_election_status(p_actor uuid, p_election uuid, p_to text, p_reason text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare e public.elections%rowtype; problems jsonb; v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
begin
  perform public._require(p_actor, p_election, 'lifecycle');
  select * into e from public.elections where id = p_election for update;
  if not found then raise exception 'ERR:not_found'; end if;
  if not public.election_transition_allowed(e.status, p_to) then raise exception 'ERR:invalid_transition'; end if;
  if p_to in ('paused','cancelled','completed') and (v_reason is null or char_length(v_reason) < 3) then
    raise exception 'ERR:reason_required'; end if;
  if v_reason is not null and char_length(v_reason) > 500 then raise exception 'ERR:invalid_reason'; end if;

  if p_to = 'scheduled' then
    problems := public.publish_problems(p_election);
    if jsonb_array_length(problems) > 0 then
      raise exception 'ERR:publish_blocked' using detail = problems::text;
    end if;
  elsif p_to = 'ongoing' and e.status = 'scheduled' then
    if e.starts_at is not null and now() < e.starts_at then raise exception 'ERR:before_start'; end if;
    if e.ends_at is not null and now() >= e.ends_at then raise exception 'ERR:after_end'; end if;
    if exists(select 1 from public.candidates where election_id = p_election and approval_status = 'pending') then
      raise exception 'ERR:pending_candidates'; end if;
  elsif p_to = 'ongoing' and e.status = 'paused' then
    if e.ends_at is not null and now() >= e.ends_at then raise exception 'ERR:after_end'; end if;
  end if;

  perform set_config('app.status_change', '1', true);
  update public.elections set status = p_to, status_changed_at = now(), updated_at = now(),
         published_at = case when p_to = 'scheduled' then now() else published_at end
   where id = p_election;
  perform set_config('app.status_change', '', true);
  perform public._audit(e.school_id, p_actor, 'election.status_changed', 'election', p_election,
          jsonb_build_object('from', e.status, 'to', p_to, 'reason', v_reason));
  return jsonb_build_object('from', e.status, 'to', p_to);
end $$;

-- ===========================================================================
-- 7. Positions
-- ===========================================================================
create or replace function public.save_position(p_actor uuid, p_election uuid, p_position uuid, p_data jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare e public.elections%rowtype; pos public.election_positions%rowtype;
  v_title text; v_order int; v_min int; v_max int; v_abs boolean; v_id uuid;
begin
  perform public._require(p_actor, p_election, 'edit');
  select * into e from public.elections where id = p_election for update;
  if not found then raise exception 'ERR:not_found'; end if;
  if e.status not in ('draft','scheduled') then raise exception 'ERR:election_locked'; end if;
  if exists(select 1 from public.ballots where election_id = p_election) then raise exception 'ERR:has_ballots'; end if;
  if p_position is not null then
    select * into pos from public.election_positions where id = p_position and election_id = p_election for update;
    if not found then raise exception 'ERR:not_found'; end if;
  end if;
  v_title := case when p_position is null or p_data ? 'title' then public._txt(p_data,'title',2,120,true) else pos.title end;
  v_order := case when p_data ? 'sort_order' then public._int(p_data,'sort_order',0,1000,true) else coalesce(pos.sort_order, 0) end;
  v_min   := case when p_data ? 'min_selections' then public._int(p_data,'min_selections',0,20,true) else coalesce(pos.min_selections, 0) end;
  v_max   := case when p_data ? 'max_selections' then public._int(p_data,'max_selections',1,20,true) else coalesce(pos.max_selections, 1) end;
  v_abs   := case when p_data ? 'allow_abstain' then coalesce((p_data ->> 'allow_abstain')::boolean, false) else coalesce(pos.allow_abstain, false) end;
  if v_max < v_min then raise exception 'ERR:invalid_selection_limits'; end if;
  begin
    if p_position is null then
      insert into public.election_positions(election_id, title, sort_order, min_selections, max_selections, allow_abstain)
      values (p_election, v_title, v_order, v_min, v_max, v_abs) returning id into v_id;
    else
      update public.election_positions set title = v_title, sort_order = v_order, min_selections = v_min,
             max_selections = v_max, allow_abstain = v_abs where id = p_position returning id into v_id;
    end if;
  exception when unique_violation then raise exception 'ERR:duplicate_position';
  end;
  perform public._audit(e.school_id, p_actor, case when p_position is null then 'position.created' else 'position.updated' end,
          'position', v_id, jsonb_build_object('election_id', p_election, 'title', v_title));
  return v_id;
end $$;

create or replace function public.delete_position(p_actor uuid, p_position uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare pos public.election_positions%rowtype; e public.elections%rowtype;
begin
  select * into pos from public.election_positions where id = p_position;
  if not found then raise exception 'ERR:not_found'; end if;
  perform public._require(p_actor, pos.election_id, 'edit');
  select * into e from public.elections where id = pos.election_id for update;
  if e.status not in ('draft','scheduled') then raise exception 'ERR:election_locked'; end if;
  if exists(select 1 from public.candidate_positions where position_id = p_position)
     or exists(select 1 from public.ballot_selections where position_id = p_position) then
    raise exception 'ERR:position_in_use'; end if;
  delete from public.election_positions where id = p_position;
  perform public._audit(e.school_id, p_actor, 'position.deleted', 'position', p_position, jsonb_build_object('election_id', e.id, 'title', pos.title));
end $$;

create or replace function public.reorder_positions(p_actor uuid, p_election uuid, p_ids uuid[])
returns void language plpgsql security definer set search_path = '' as $$
declare e public.elections%rowtype; i int;
begin
  perform public._require(p_actor, p_election, 'edit');
  select * into e from public.elections where id = p_election for update;
  if not found then raise exception 'ERR:not_found'; end if;
  if e.status not in ('draft','scheduled') then raise exception 'ERR:election_locked'; end if;
  if (select count(distinct x) from unnest(p_ids) x) <> cardinality(p_ids)
     or cardinality(p_ids) <> (select count(*) from public.election_positions where election_id = p_election)
     or exists(select 1 from unnest(p_ids) x where not exists(select 1 from public.election_positions p where p.id = x and p.election_id = p_election)) then
    raise exception 'ERR:invalid_order'; end if;
  for i in 1 .. cardinality(p_ids) loop
    update public.election_positions set sort_order = i * 10 where id = p_ids[i];
  end loop;
  perform public._audit(e.school_id, p_actor, 'position.reordered', 'election', p_election, jsonb_build_object('count', cardinality(p_ids)));
end $$;

-- ===========================================================================
-- 8. Candidates (atomic: candidate + position links + audit commit or roll back together)
-- ===========================================================================
create or replace function public._achievements(p jsonb)
returns text[] language plpgsql immutable set search_path = '' as $$
declare a text[] := '{}'; v jsonb;
begin
  if not (p ? 'achievements') or jsonb_typeof(p -> 'achievements') = 'null' then return a; end if;
  if jsonb_typeof(p -> 'achievements') <> 'array' or jsonb_array_length(p -> 'achievements') > 20 then raise exception 'ERR:invalid_achievements'; end if;
  for v in select * from jsonb_array_elements(p -> 'achievements') loop
    if jsonb_typeof(v) <> 'string' or char_length(btrim(v #>> '{}')) not between 1 and 200 then raise exception 'ERR:invalid_achievements'; end if;
    a := a || btrim(v #>> '{}');
  end loop;
  return a;
end $$;

create or replace function public._check_positions(p_election uuid, p_ids uuid[])
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_ids is null or cardinality(p_ids) = 0 or cardinality(p_ids) > 10 then raise exception 'ERR:invalid_positions'; end if;
  if (select count(distinct x) from unnest(p_ids) x) <> cardinality(p_ids) then raise exception 'ERR:duplicate_positions'; end if;
  if (select count(*) from public.election_positions where election_id = p_election and id = any(p_ids)) <> cardinality(p_ids) then
    raise exception 'ERR:position_not_in_election'; end if;
end $$;

create or replace function public.register_candidate(p_actor uuid, p_election uuid, p_data jsonb, p_position_ids uuid[])
returns uuid language plpgsql security definer set search_path = '' as $$
declare e public.elections%rowtype; v_id uuid; v_num int; v_name text;
begin
  perform public._require(p_actor, p_election, 'candidates');
  select * into e from public.elections where id = p_election for update;   -- serializes concurrent registrations
  if not found then raise exception 'ERR:not_found'; end if;
  if e.status not in ('draft','scheduled') then raise exception 'ERR:election_locked'; end if;
  v_num  := public._int(p_data, 'candidate_number', 1, 9999, true);
  v_name := public._txt(p_data, 'full_name', 2, 160, true);
  perform public._check_positions(p_election, p_position_ids);
  begin
    insert into public.candidates(election_id, candidate_number, full_name, grade, section, party, slogan, biography, platform, achievements, approval_status)
    values (p_election, v_num, v_name,
            coalesce(public._txt(p_data,'grade',0,40),''), coalesce(public._txt(p_data,'section',0,80),''),
            coalesce(public._txt(p_data,'party',0,120),''), coalesce(public._txt(p_data,'slogan',0,300),''),
            coalesce(public._txt(p_data,'biography',0,3000),''), coalesce(public._txt(p_data,'platform',0,5000),''),
            public._achievements(p_data), 'pending')
    returning id into v_id;
  exception when unique_violation then raise exception 'ERR:duplicate_candidate_number';
  end;
  insert into public.candidate_positions(election_id, candidate_id, position_id)
  select p_election, v_id, x from unnest(p_position_ids) x;
  perform public._audit(e.school_id, p_actor, 'candidate.created', 'candidate', v_id,
          jsonb_build_object('election_id', p_election, 'positions', cardinality(p_position_ids)));
  return v_id;
end $$;

create or replace function public.update_candidate(p_actor uuid, p_candidate uuid, p_data jsonb, p_position_ids uuid[] default null)
returns void language plpgsql security definer set search_path = '' as $$
declare c public.candidates%rowtype; e public.elections%rowtype;
begin
  select * into c from public.candidates where id = p_candidate;
  if not found then raise exception 'ERR:not_found'; end if;
  perform public._require(p_actor, c.election_id, 'candidates');
  select * into e from public.elections where id = c.election_id for update;
  select * into c from public.candidates where id = p_candidate for update;
  if e.status not in ('draft','scheduled') then raise exception 'ERR:election_locked'; end if;
  if c.approval_status = 'archived' then raise exception 'ERR:candidate_archived'; end if;
  begin
    update public.candidates set
      candidate_number = case when p_data ? 'candidate_number' then public._int(p_data,'candidate_number',1,9999,true) else candidate_number end,
      full_name = case when p_data ? 'full_name' then public._txt(p_data,'full_name',2,160,true) else full_name end,
      grade     = case when p_data ? 'grade'     then coalesce(public._txt(p_data,'grade',0,40),'')      else grade end,
      section   = case when p_data ? 'section'   then coalesce(public._txt(p_data,'section',0,80),'')    else section end,
      party     = case when p_data ? 'party'     then coalesce(public._txt(p_data,'party',0,120),'')     else party end,
      slogan    = case when p_data ? 'slogan'    then coalesce(public._txt(p_data,'slogan',0,300),'')    else slogan end,
      biography = case when p_data ? 'biography' then coalesce(public._txt(p_data,'biography',0,3000),'') else biography end,
      platform  = case when p_data ? 'platform'  then coalesce(public._txt(p_data,'platform',0,5000),'') else platform end,
      achievements = case when p_data ? 'achievements' then public._achievements(p_data) else achievements end,
      updated_at = now()
    where id = p_candidate;
  exception when unique_violation then raise exception 'ERR:duplicate_candidate_number';
  end;
  if p_position_ids is not null then
    perform public._check_positions(c.election_id, p_position_ids);
    delete from public.candidate_positions where candidate_id = p_candidate and not (position_id = any(p_position_ids));
    insert into public.candidate_positions(election_id, candidate_id, position_id)
    select c.election_id, p_candidate, x from unnest(p_position_ids) x
    on conflict (candidate_id, position_id) do nothing;
  end if;
  perform public._audit(e.school_id, p_actor, 'candidate.updated', 'candidate', p_candidate,
          jsonb_build_object('election_id', c.election_id, 'fields', (select coalesce(jsonb_agg(k), '[]'::jsonb) from jsonb_object_keys(p_data) k), 'positions_changed', p_position_ids is not null));
end $$;

create or replace function public.set_candidate_status(p_actor uuid, p_candidate uuid, p_status text, p_reason text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare c public.candidates%rowtype; e public.elections%rowtype; v_reason text := nullif(btrim(coalesce(p_reason,'')), '');
begin
  select * into c from public.candidates where id = p_candidate;
  if not found then raise exception 'ERR:not_found'; end if;
  perform public._require(p_actor, c.election_id, 'candidates');
  select * into e from public.elections where id = c.election_id for update;
  select * into c from public.candidates where id = p_candidate for update;
  if p_status not in ('pending','approved','disqualified','archived') then raise exception 'ERR:invalid_status'; end if;
  if not ((c.approval_status, p_status) in (
        ('pending','approved'), ('pending','disqualified'), ('pending','archived'),
        ('approved','pending'), ('approved','disqualified'), ('approved','archived'),
        ('disqualified','pending'), ('disqualified','archived'))) then
    raise exception 'ERR:invalid_status_transition'; end if;
  if p_status in ('approved','pending') and e.status not in ('draft','scheduled') then raise exception 'ERR:election_locked'; end if;
  if p_status = 'archived' and e.status in ('ongoing','paused') then raise exception 'ERR:election_locked'; end if;
  if p_status = 'disqualified' and e.status not in ('draft','scheduled','ongoing','paused') then raise exception 'ERR:election_locked'; end if;
  if p_status = 'disqualified' and (v_reason is null or char_length(v_reason) < 3) then raise exception 'ERR:reason_required'; end if;
  if v_reason is not null and char_length(v_reason) > 500 then raise exception 'ERR:invalid_reason'; end if;
  if p_status = 'approved' and not exists(select 1 from public.candidate_positions where candidate_id = p_candidate) then
    raise exception 'ERR:no_position'; end if;
  update public.candidates set approval_status = p_status, status_reason = v_reason, updated_at = now() where id = p_candidate;
  perform public._audit(e.school_id, p_actor, 'candidate.status_changed', 'candidate', p_candidate,
          jsonb_build_object('election_id', c.election_id, 'from', c.approval_status, 'to', p_status, 'reason', v_reason));
end $$;

-- Returns the previous photo path so the server can delete the old file after the swap.
create or replace function public.set_candidate_photo(p_actor uuid, p_candidate uuid, p_path text)
returns text language plpgsql security definer set search_path = '' as $$
declare c public.candidates%rowtype; e public.elections%rowtype; old text;
begin
  select * into c from public.candidates where id = p_candidate;
  if not found then raise exception 'ERR:not_found'; end if;
  perform public._require(p_actor, c.election_id, 'candidates');
  select * into e from public.elections where id = c.election_id for update;
  if e.status not in ('draft','scheduled') then raise exception 'ERR:election_locked'; end if;
  if p_path is not null and p_path !~ ('^candidates/' || c.election_id::text || '/' || p_candidate::text || '/[0-9a-f-]{36}\.(jpg|png|webp)$') then
    raise exception 'ERR:invalid_photo_path'; end if;
  old := c.photo_path;
  update public.candidates set photo_path = p_path, updated_at = now() where id = p_candidate;
  perform public._audit(e.school_id, p_actor, case when p_path is null then 'candidate.photo_removed' else 'candidate.photo_set' end,
          'candidate', p_candidate, jsonb_build_object('election_id', c.election_id));
  return old;
end $$;

-- ===========================================================================
-- 9. Eligibility rules, previews, statistics
-- ===========================================================================
create or replace function public._rule_students(p_school uuid, p_rule jsonb)
returns table(student uuid) language plpgsql stable security definer set search_path = '' as $$
declare m text := p_rule ->> 'mode';
begin
  if m is null or m not in ('all','grade','section','class','department','manual') then raise exception 'ERR:invalid_rule'; end if;
  if m in ('grade','section','department') and (jsonb_typeof(p_rule -> (m || 's')) is distinct from 'array'
        or jsonb_array_length(p_rule -> (m || 's')) = 0 or jsonb_array_length(p_rule -> (m || 's')) > 100) then
    raise exception 'ERR:invalid_rule'; end if;
  if m = 'class' and (jsonb_typeof(p_rule -> 'classes') is distinct from 'array'
        or jsonb_array_length(p_rule -> 'classes') = 0 or jsonb_array_length(p_rule -> 'classes') > 100) then
    raise exception 'ERR:invalid_rule'; end if;
  return query
    select s.id from public.students s
     where s.school_id = p_school and s.enrollment_status = 'active'
       and case m
         when 'all'        then true
         when 'grade'      then lower(btrim(coalesce(s.grade,''))) in (select lower(btrim(x)) from jsonb_array_elements_text(p_rule -> 'grades') x)
         when 'section'    then lower(btrim(coalesce(s.section,''))) in (select lower(btrim(x)) from jsonb_array_elements_text(p_rule -> 'sections') x)
         when 'department' then lower(btrim(coalesce(s.department,''))) in (select lower(btrim(x)) from jsonb_array_elements_text(p_rule -> 'departments') x)
         when 'class'      then exists(select 1 from jsonb_array_elements(p_rule -> 'classes') c
                                        where lower(btrim(coalesce(c ->> 'grade',''))) = lower(btrim(coalesce(s.grade,'')))
                                          and lower(btrim(coalesce(c ->> 'section',''))) = lower(btrim(coalesce(s.section,''))))
         else false end;
end $$;

create or replace function public.preview_eligibility(p_actor uuid, p_election uuid, p_rule jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare e public.elections%rowtype; n int; total int;
begin
  perform public._require(p_actor, p_election, 'eligibility');
  select * into e from public.elections where id = p_election;
  if not found then raise exception 'ERR:not_found'; end if;
  select count(*) into n from public._rule_students(e.school_id, p_rule);
  select count(*) into total from public.students where school_id = e.school_id and enrollment_status = 'active';
  return jsonb_build_object('matching', n, 'active_students', total, 'mode', p_rule ->> 'mode');
end $$;

create or replace function public.apply_eligibility_rule(p_actor uuid, p_election uuid, p_rule jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare e public.elections%rowtype; added int := 0; enabled int := 0; disabled int := 0; protected int; total int; m text := p_rule ->> 'mode'; v_ids uuid[];
begin
  perform public._require(p_actor, p_election, 'eligibility');
  select * into e from public.elections where id = p_election for update;
  if not found then raise exception 'ERR:not_found'; end if;
  if e.status not in ('draft','scheduled') then raise exception 'ERR:election_locked'; end if;
  v_ids := array(select student from public._rule_students(e.school_id, p_rule));   -- also validates the rule

  if m <> 'manual' then
    with ins as (
      insert into public.election_eligibility(election_id, school_id, student_id, eligible)
      select p_election, e.school_id, x, true from unnest(v_ids) x
      on conflict (election_id, student_id) do nothing returning 1)
    select count(*) into added from ins;
    with up as (
      update public.election_eligibility g set eligible = true
       where g.election_id = p_election and not g.consumed and not g.eligible
         and g.student_id = any(v_ids) returning 1)
    select count(*) into enabled from up;
    with dn as (
      update public.election_eligibility g set eligible = false
       where g.election_id = p_election and not g.consumed and g.eligible
         and not (g.student_id = any(v_ids)) returning 1)
    select count(*) into disabled from dn;
  end if;
  update public.elections set eligibility_rule = p_rule, updated_at = now() where id = p_election;
  select count(*) into protected from public.election_eligibility where election_id = p_election and consumed;
  select count(*) into total from public.election_eligibility where election_id = p_election and eligible;
  perform public._audit(e.school_id, p_actor, 'eligibility.rule_applied', 'election', p_election,
          jsonb_build_object('mode', m, 'added', added, 'enabled', enabled, 'disabled', disabled, 'protected_consumed', protected, 'eligible_total', total));
  return jsonb_build_object('added', added, 'enabled', enabled, 'disabled', disabled, 'protected_consumed', protected, 'eligible_total', total);
end $$;

create or replace function public.election_stats(p_actor uuid, p_election uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform public._require(p_actor, p_election, 'stats');
  return jsonb_build_object(
    'positions',  (select count(*) from public.election_positions where election_id = p_election),
    'candidates', jsonb_build_object(
        'total',        (select count(*) from public.candidates where election_id = p_election),
        'pending',      (select count(*) from public.candidates where election_id = p_election and approval_status = 'pending'),
        'approved',     (select count(*) from public.candidates where election_id = p_election and approval_status = 'approved'),
        'disqualified', (select count(*) from public.candidates where election_id = p_election and approval_status = 'disqualified'),
        'archived',     (select count(*) from public.candidates where election_id = p_election and approval_status = 'archived')),
    'eligible',           (select count(*) from public.election_eligibility where election_id = p_election and eligible),
    'voted',              (select count(*) from public.election_eligibility where election_id = p_election and consumed),
    'eligible_unprovisioned', (select count(*) from public.election_eligibility g
                                where g.election_id = p_election and g.eligible
                                  and not exists(select 1 from public.student_identities i where i.student_id = g.student_id)),
    'organizers', (select count(*) from public.organizer_assignments where election_id = p_election and active));
end $$;

create or replace function public.eligible_student_list(p_actor uuid, p_election uuid, p_limit int default 50, p_offset int default 0)
returns table(student_id text, full_name text, grade text, section text, consumed boolean)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public._require(p_actor, p_election, 'students');
  return query
    select s.student_id, s.full_name, s.grade, s.section, g.consumed
      from public.election_eligibility g join public.students s on s.id = g.student_id
     where g.election_id = p_election and g.eligible
     order by s.full_name limit least(greatest(p_limit,1),200) offset greatest(p_offset,0);
end $$;

-- ===========================================================================
-- 10. RLS additions, grants, storage
-- ===========================================================================
-- Staff (admins + assigned organizers) can read non-public election content; public stays published-only.
create policy positions_staff_read on public.election_positions for select to authenticated
  using (exists(select 1 from public.elections e where e.id = election_id and (public.is_school_admin(e.school_id) or public.is_assigned_organizer(e.id))));
create policy candidates_staff_read on public.candidates for select to authenticated
  using (exists(select 1 from public.elections e where e.id = election_id and (public.is_school_admin(e.school_id) or public.is_assigned_organizer(e.id))));
create policy candidate_positions_staff_read on public.candidate_positions for select to authenticated
  using (exists(select 1 from public.elections e where e.id = election_id and (public.is_school_admin(e.school_id) or public.is_assigned_organizer(e.id))));

-- Phase 2 created the public-read POLICIES but never granted table access, so they could not work.
-- Column-level grants: private settings (eligibility rule, voting rules, rejection reasons, candidate section) stay hidden.
grant select (id, school_id, title, description, category, school_year, starts_at, ends_at, status, results_visibility, banner_path, published_at)
  on public.elections to anon, authenticated;
grant select on public.election_positions to anon, authenticated;
grant select (id, election_id, candidate_number, full_name, grade, party, slogan, biography, platform, photo_path, achievements, approval_status)
  on public.candidates to anon, authenticated;
grant select on public.candidate_positions to anon, authenticated;

-- Server-side (service_role) read access needed by the admin screens. Writes happen only through the functions above.
grant select on public.elections, public.election_positions, public.candidates, public.candidate_positions,
  public.election_eligibility, public.organizer_assignments, public.organizer_users, public.role_permissions,
  public.students, public.student_identities, public.audit_logs to service_role;

-- Functions: callable by the server only (never by browsers).
revoke all on function
  public._txt(jsonb,text,int,int,boolean), public._int(jsonb,text,int,int,boolean), public._ts(jsonb,text,boolean),
  public._audit(uuid,uuid,text,text,uuid,jsonb), public._achievements(jsonb), public._check_positions(uuid,uuid[]),
  public._rule_students(uuid,jsonb), public._require(uuid,uuid,text), public.staff_scope(uuid,uuid),
  public.can_manage_election(uuid,uuid,text), public.election_transition_allowed(text,text),
  public.election_voting_window_open(uuid), public.publish_problems(uuid),
  public.create_election(uuid,uuid,jsonb), public.update_election(uuid,uuid,jsonb),
  public.change_election_status(uuid,uuid,text,text), public.save_position(uuid,uuid,uuid,jsonb),
  public.delete_position(uuid,uuid), public.reorder_positions(uuid,uuid,uuid[]),
  public.register_candidate(uuid,uuid,jsonb,uuid[]), public.update_candidate(uuid,uuid,jsonb,uuid[]),
  public.set_candidate_status(uuid,uuid,text,text), public.set_candidate_photo(uuid,uuid,text),
  public.preview_eligibility(uuid,uuid,jsonb), public.apply_eligibility_rule(uuid,uuid,jsonb),
  public.election_stats(uuid,uuid), public.eligible_student_list(uuid,uuid,int,int)
from public, anon, authenticated;

grant execute on function
  public.can_manage_election(uuid,uuid,text), public.election_transition_allowed(text,text),
  public.election_voting_window_open(uuid), public.publish_problems(uuid),
  public.create_election(uuid,uuid,jsonb), public.update_election(uuid,uuid,jsonb),
  public.change_election_status(uuid,uuid,text,text), public.save_position(uuid,uuid,uuid,jsonb),
  public.delete_position(uuid,uuid), public.reorder_positions(uuid,uuid,uuid[]),
  public.register_candidate(uuid,uuid,jsonb,uuid[]), public.update_candidate(uuid,uuid,jsonb,uuid[]),
  public.set_candidate_status(uuid,uuid,text,text), public.set_candidate_photo(uuid,uuid,text),
  public.preview_eligibility(uuid,uuid,jsonb), public.apply_eligibility_rule(uuid,uuid,jsonb),
  public.election_stats(uuid,uuid), public.eligible_student_list(uuid,uuid,int,int)
to service_role;

-- Private storage buckets (no public URLs; the server hands out short-lived signed links).
do $$
begin
  if to_regclass('storage.buckets') is not null then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
      ('candidate-photos', 'candidate-photos', false, 2097152, array['image/jpeg','image/png','image/webp']),
      ('election-banners', 'election-banners', false, 3145728, array['image/jpeg','image/png','image/webp'])
    on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit,
                                   allowed_mime_types = excluded.allowed_mime_types;
  end if;
end $$;
