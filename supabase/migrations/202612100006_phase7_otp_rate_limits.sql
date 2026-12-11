-- Phase 7 preparation only. Run once after Phase 6 migration.
create table public.student_otp_rate_limits (
 student_id uuid not null references public.students(id),
 election_id uuid not null references public.elections(id),
 window_started timestamptz not null default now(),
 request_count integer not null default 0 check(request_count>=0),
 last_requested_at timestamptz,
 primary key(student_id,election_id)
);
alter table public.student_otp_rate_limits enable row level security;
revoke all on public.student_otp_rate_limits from anon,authenticated;
create or replace function public.reserve_student_otp(p_student uuid,p_election uuid)
returns boolean language plpgsql security definer set search_path='' as $$
declare r public.student_otp_rate_limits%rowtype;
begin
 insert into public.student_otp_rate_limits(student_id,election_id) values(p_student,p_election) on conflict do nothing;
 select * into r from public.student_otp_rate_limits where student_id=p_student and election_id=p_election for update;
 if r.window_started < now()-interval '1 hour' then
   update public.student_otp_rate_limits set window_started=now(),request_count=1,last_requested_at=now() where student_id=p_student and election_id=p_election;
   return true;
 end if;
 if r.request_count>=3 or (r.last_requested_at is not null and r.last_requested_at>now()-interval '60 seconds') then return false; end if;
 update public.student_otp_rate_limits set request_count=request_count+1,last_requested_at=now() where student_id=p_student and election_id=p_election;
 return true;
end $$;
revoke all on function public.reserve_student_otp(uuid,uuid) from public,anon,authenticated;
grant execute on function public.reserve_student_otp(uuid,uuid) to service_role;
