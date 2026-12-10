-- Run once after Phase 2 migrations on a disposable development project.
create table public.admin_login_limits(fingerprint text primary key check(length(fingerprint)=64),attempts int not null default 0,window_started timestamptz not null default now(),locked_until timestamptz,updated_at timestamptz not null default now());
create table public.admin_auth_events(id bigint generated always as identity primary key,user_id uuid,event_type text not null,portal text not null check(portal in ('admin','organizer')),created_at timestamptz not null default now());
alter table public.admin_login_limits enable row level security;
alter table public.admin_auth_events enable row level security;
revoke all on public.admin_login_limits,public.admin_auth_events from public,anon,authenticated;
create or replace function public.check_admin_login_limit(p_fingerprint text,p_success boolean default false) returns boolean language plpgsql security definer set search_path='' as $$
declare r public.admin_login_limits%rowtype;
begin
 if p_fingerprint !~ '^[a-f0-9]{64}$' then return false;end if;
 insert into public.admin_login_limits(fingerprint) values(p_fingerprint) on conflict do nothing;
 select * into r from public.admin_login_limits where fingerprint=p_fingerprint for update;
 if p_success then update public.admin_login_limits set attempts=0,locked_until=null,window_started=now() where fingerprint=p_fingerprint;return true;end if;
 if r.locked_until>now() then return false;end if;
 if r.window_started<now()-interval '15 minutes' then update public.admin_login_limits set attempts=1,window_started=now(),locked_until=null where fingerprint=p_fingerprint;return true;end if;
 update public.admin_login_limits set attempts=r.attempts+1,locked_until=case when r.attempts+1>=5 then now()+interval '15 minutes' else null end where fingerprint=p_fingerprint;
 return r.attempts+1<5;
end $$;
revoke all on function public.check_admin_login_limit(text,boolean) from public,anon,authenticated;
grant execute on function public.check_admin_login_limit(text,boolean) to service_role;
create unique index admin_username_global_unique on public.admin_users(username);
create unique index organizer_username_global_unique on public.organizer_users(username);
