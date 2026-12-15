-- Phase 8 completion (part 2): organizer assignment and organizer edit permission,
-- both written only through secure functions that check the caller is a Super Admin
-- of the same school. Incremental: run AFTER 202612110008_phase8_completion.sql.

create or replace function public.set_organizer_assignment(
  p_actor uuid, p_election uuid, p_organizer uuid,
  p_candidates boolean, p_students boolean, p_active boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare e public.elections%rowtype;
begin
  select * into e from public.elections where id = p_election;
  if not found then raise exception 'ERR:not_found'; end if;
  if p_actor is null or not exists(select 1 from public.admin_users a
       where a.id = p_actor and a.school_id = e.school_id and a.active) then
    raise exception 'ERR:forbidden'; end if;
  if not exists(select 1 from public.organizer_users o where o.id = p_organizer and o.school_id = e.school_id) then
    raise exception 'ERR:invalid_organizer'; end if;
  if e.status = 'archived' then raise exception 'ERR:election_locked'; end if;
  insert into public.organizer_assignments(organizer_id, election_id, active, can_manage_candidates, can_manage_students)
  values (p_organizer, p_election, coalesce(p_active, false), coalesce(p_candidates, false), coalesce(p_students, false))
  on conflict (organizer_id, election_id) do update set
    active = excluded.active,
    can_manage_candidates = excluded.can_manage_candidates,
    can_manage_students = excluded.can_manage_students;
  perform public._audit(e.school_id, p_actor, 'organizer.assignment_changed', 'election', p_election,
    jsonb_build_object('organizer_id', p_organizer, 'active', coalesce(p_active,false),
                       'can_manage_candidates', coalesce(p_candidates,false), 'can_manage_students', coalesce(p_students,false)));
end $$;

create or replace function public.set_organizer_edit_permission(p_actor uuid, p_school uuid, p_enabled boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_actor is null or not exists(select 1 from public.admin_users a
       where a.id = p_actor and a.school_id = p_school and a.active) then
    raise exception 'ERR:forbidden'; end if;
  insert into public.role_permissions(school_id, role_name, permission_key, enabled)
  values (p_school, 'organizer', 'elections.edit', coalesce(p_enabled, false))
  on conflict (school_id, role_name, permission_key) do update set enabled = excluded.enabled;
  perform public._audit(p_school, p_actor, 'organizer.edit_permission_changed', 'school', null,
    jsonb_build_object('permission', 'elections.edit', 'enabled', coalesce(p_enabled, false)));
end $$;

revoke all on function
  public.set_organizer_assignment(uuid,uuid,uuid,boolean,boolean,boolean),
  public.set_organizer_edit_permission(uuid,uuid,boolean)
from public, anon, authenticated;
grant execute on function
  public.set_organizer_assignment(uuid,uuid,uuid,boolean,boolean,boolean),
  public.set_organizer_edit_permission(uuid,uuid,boolean)
to service_role;
