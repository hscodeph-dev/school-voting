-- Permanent deletion of records by a Super Admin, in one transaction.
create or replace function public.guard_election_structure() returns trigger
language plpgsql set search_path = '' as $$
declare eid uuid; st text;
begin
  if coalesce(current_setting('app.record_delete', true), '') = '1' and tg_op = 'DELETE' then return old; end if;
  eid := coalesce(new.election_id, old.election_id);
  select status into st from public.elections where id = eid;
  if st is not null and st not in ('draft','scheduled') then raise exception 'ERR:election_locked'; end if;
  return coalesce(new, old);
end $$;

create or replace function public.admin_delete_record(p_actor uuid, p_kind text, p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_school uuid; v_label text; v_status text; v_table text;
begin
  select school_id into v_school from public.admin_users where id = p_actor and active;
  if v_school is null then raise exception 'ERR:forbidden'; end if;

  if p_kind = 'election' then
    select title, status into v_label, v_status from public.elections where id = p_id and school_id = v_school for update;
    if not found then raise exception 'ERR:not_found'; end if;
    if v_status in ('ongoing','paused') then raise exception 'ERR:election_running'; end if;
    perform set_config('app.record_delete', '1', true);
    update public.support_requests set election_id = null where election_id = p_id;
    update public.announcements set election_id = null where election_id = p_id;
    foreach v_table in array array['result_notices','result_publications','result_aggregate_snapshots','result_publication_settings','spent_ballot_tokens','ballot_selections','ballots'] loop
      if to_regclass('public.' || v_table) is not null then
        execute format('delete from public.%I where election_id = $1', v_table) using p_id;
      end if;
    end loop;
    if to_regclass('public.voting_authorizations') is not null then
      delete from public.voting_authorizations where eligibility_id in (select id from public.election_eligibility where election_id = p_id);
    end if;
    delete from public.election_eligibility where election_id = p_id;
    delete from public.student_verification_sessions where election_id = p_id;
    delete from public.verification_challenges where election_id = p_id;
    delete from public.student_otp_rate_limits where election_id = p_id;
    delete from public.organizer_assignments where election_id = p_id;
    delete from public.election_statistics where election_id = p_id;
    delete from public.candidate_positions where election_id = p_id;
    delete from public.candidates where election_id = p_id;
    delete from public.election_positions where election_id = p_id;
    delete from public.elections where id = p_id;
    perform set_config('app.record_delete', '', true);

  elsif p_kind = 'candidate' then
    select c.full_name, e.status into v_label, v_status from public.candidates c
      join public.elections e on e.id = c.election_id where c.id = p_id and e.school_id = v_school for update of e;
    if not found then raise exception 'ERR:not_found'; end if;
    if v_status not in ('draft','scheduled') then raise exception 'ERR:candidate_locked'; end if;
    delete from public.candidate_positions where candidate_id = p_id;
    delete from public.candidates where id = p_id;

  elsif p_kind = 'student' then
    select student_id into v_label from public.students where id = p_id and school_id = v_school for update;
    if not found then raise exception 'ERR:not_found'; end if;
    if exists (select 1 from public.election_eligibility where student_id = p_id and (ballot_token_issued or consumed)) then
      raise exception 'ERR:student_has_voted';
    end if;
    if to_regclass('public.voting_authorizations') is not null then
      delete from public.voting_authorizations where eligibility_id in (select id from public.election_eligibility where student_id = p_id);
    end if;
    delete from public.election_eligibility where student_id = p_id;
    delete from public.student_verification_sessions where student_id = p_id;
    delete from public.verification_challenges where student_id = p_id;
    delete from public.student_otp_rate_limits where student_id = p_id;
    delete from public.student_identities where student_id = p_id;
    delete from public.students where id = p_id;

  elsif p_kind = 'request' then
    delete from public.support_requests where id = p_id and school_id = v_school returning concern_type into v_label;
    if not found then raise exception 'ERR:not_found'; end if;
  else
    raise exception 'ERR:invalid';
  end if;

  insert into public.audit_logs(school_id, actor_id, action, target_type, target_id, metadata)
  values (v_school, p_actor, p_kind || '.deleted', p_kind, p_id, jsonb_build_object('label', v_label));
end $$;
revoke all on function public.admin_delete_record(uuid, text, uuid) from public, anon, authenticated;
grant execute on function public.admin_delete_record(uuid, text, uuid) to service_role;
