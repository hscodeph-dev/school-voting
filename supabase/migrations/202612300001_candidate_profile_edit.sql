-- Candidate profile and photo stay editable while an election is ongoing, paused or completed.
-- Name, candidate number and positions remain locked after the election leaves draft/scheduled.

create or replace function public.update_candidate(p_actor uuid, p_candidate uuid, p_data jsonb, p_position_ids uuid[] default null)
returns void language plpgsql security definer set search_path = '' as $$
declare c public.candidates%rowtype; e public.elections%rowtype;
begin
  select * into c from public.candidates where id = p_candidate;
  if not found then raise exception 'ERR:not_found'; end if;
  perform public._require(p_actor, c.election_id, 'candidates');
  select * into e from public.elections where id = c.election_id for update;
  select * into c from public.candidates where id = p_candidate for update;
  if e.status not in ('draft','scheduled','ongoing','paused','completed') then raise exception 'ERR:election_locked'; end if;
  -- Once voting has started, what identifies a candidate on the ballot stays fixed.
  if e.status not in ('draft','scheduled') and (
       p_position_ids is not null
    or (p_data ? 'full_name' and public._txt(p_data,'full_name',2,160,true) is distinct from c.full_name)
    or (p_data ? 'candidate_number' and public._int(p_data,'candidate_number',1,9999,true) is distinct from c.candidate_number)
  ) then raise exception 'ERR:election_locked'; end if;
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

create or replace function public.set_candidate_photo(p_actor uuid, p_candidate uuid, p_path text)
returns text language plpgsql security definer set search_path = '' as $$
declare c public.candidates%rowtype; e public.elections%rowtype; old text;
begin
  select * into c from public.candidates where id = p_candidate;
  if not found then raise exception 'ERR:not_found'; end if;
  perform public._require(p_actor, c.election_id, 'candidates');
  select * into e from public.elections where id = c.election_id for update;
  if e.status not in ('draft','scheduled','ongoing','paused','completed') then raise exception 'ERR:election_locked'; end if;
  if c.approval_status = 'archived' then raise exception 'ERR:candidate_archived'; end if;
  if p_path is not null and p_path !~ ('^candidates/' || c.election_id::text || '/' || p_candidate::text || '/[0-9a-f-]{36}\.(jpg|png|webp)$') then
    raise exception 'ERR:invalid_photo_path'; end if;
  old := c.photo_path;
  update public.candidates set photo_path = p_path, updated_at = now() where id = p_candidate;
  perform public._audit(e.school_id, p_actor, case when p_path is null then 'candidate.photo_removed' else 'candidate.photo_set' end,
          'candidate', p_candidate, jsonb_build_object('election_id', c.election_id));
  return old;
end $$;
