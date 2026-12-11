-- Phase 7 completion: student identity mapping, verified sessions, abuse limits
-- and atomic OTP challenge functions.
--
-- Run ONCE, in the Supabase SQL Editor, after:
--   202612100006_phase7_otp_rate_limits.sql
-- This migration is incremental. It does not drop or recreate existing tables
-- and does not change any existing RLS policy.

-- ---------------------------------------------------------------------------
-- 1. Student identity mapping (student record -> Supabase Auth user)
-- ---------------------------------------------------------------------------
create table public.student_identities (
  student_id   uuid primary key,
  school_id    uuid not null,
  auth_user_id uuid not null unique references auth.users(id) on delete restrict,
  created_at   timestamptz not null default now(),
  foreign key (student_id, school_id) references public.students(id, school_id) on delete restrict
);

-- A staff (admin/organizer) Auth account must never double as a student identity,
-- otherwise a student OTP could sign in as staff. Enforced in both directions.
create or replace function public.assert_identity_not_staff() returns trigger
language plpgsql set search_path = '' as $$
begin
  if exists (select 1 from public.admin_users where id = new.auth_user_id)
     or exists (select 1 from public.organizer_users where id = new.auth_user_id) then
    raise exception 'Auth identity belongs to a staff account';
  end if;
  return new;
end $$;
create trigger trg_identity_not_staff before insert or update on public.student_identities
  for each row execute function public.assert_identity_not_staff();

create or replace function public.assert_staff_not_student() returns trigger
language plpgsql set search_path = '' as $$
begin
  if exists (select 1 from public.student_identities where auth_user_id = new.id) then
    raise exception 'Auth identity already belongs to a student';
  end if;
  return new;
end $$;
create trigger trg_admin_not_student before insert or update of id on public.admin_users
  for each row execute function public.assert_staff_not_student();
create trigger trg_organizer_not_student before insert or update of id on public.organizer_users
  for each row execute function public.assert_staff_not_student();

-- ---------------------------------------------------------------------------
-- 2. Election-bound verified sessions (only a hash of the cookie token is stored)
-- ---------------------------------------------------------------------------
create table public.student_verification_sessions (
  id                    uuid primary key default gen_random_uuid(),
  token_hash            text not null unique,
  student_id            uuid not null,
  school_id             uuid not null,
  election_id           uuid not null,
  created_at            timestamptz not null default now(),
  expires_at            timestamptz not null,
  identity_confirmed_at timestamptz,
  revoked_at            timestamptz,
  check (expires_at > created_at),
  foreign key (student_id, school_id)  references public.students(id, school_id),
  foreign key (election_id, school_id) references public.elections(id, school_id)
);
create index student_sessions_active_idx on public.student_verification_sessions(student_id, election_id)
  where revoked_at is null;

-- ---------------------------------------------------------------------------
-- 3. Generic atomic rate limiter (per IP, per identifier, per challenge ...)
-- ---------------------------------------------------------------------------
create table public.student_rate_limits (
  key            text primary key,
  window_started timestamptz not null default now(),
  hits           integer not null default 0 check (hits >= 0),
  last_hit       timestamptz
);

create or replace function public.hit_rate_limit(
  p_key text, p_max integer, p_window_seconds integer, p_cooldown_seconds integer
) returns boolean language plpgsql security definer set search_path = '' as $$
declare r public.student_rate_limits%rowtype;
begin
  insert into public.student_rate_limits(key) values (p_key) on conflict (key) do nothing;
  select * into r from public.student_rate_limits where key = p_key for update;
  if r.window_started < now() - make_interval(secs => p_window_seconds) then
    update public.student_rate_limits set window_started = now(), hits = 1, last_hit = now() where key = p_key;
    return true;
  end if;
  if r.hits >= p_max
     or (p_cooldown_seconds > 0 and r.last_hit is not null
         and r.last_hit > now() - make_interval(secs => p_cooldown_seconds)) then
    return false;
  end if;
  update public.student_rate_limits set hits = hits + 1, last_hit = now() where key = p_key;
  return true;
end $$;

-- ---------------------------------------------------------------------------
-- 4. Atomic OTP challenge functions (uses the existing verification_challenges table)
--    challenge_digest stores an HMAC of a random nonce, never an OTP code.
-- ---------------------------------------------------------------------------
create unique index verification_challenges_digest_uq on public.verification_challenges(challenge_digest);

create or replace function public.create_otp_challenge(
  p_student uuid, p_election uuid, p_digest text, p_ttl_seconds integer
) returns uuid language plpgsql security definer set search_path = '' as $$
declare v uuid;
begin
  -- Only the newest code is usable: close every earlier open challenge.
  update public.verification_challenges set consumed_at = now()
   where student_id = p_student and election_id = p_election and consumed_at is null;
  insert into public.verification_challenges(student_id, election_id, challenge_digest, expires_at)
  values (p_student, p_election, p_digest, now() + make_interval(secs => p_ttl_seconds))
  returning id into v;
  return v;
end $$;

-- Counts one verification attempt. Row lock makes concurrent attempts serial,
-- so no more than 5 attempts can ever be granted per challenge.
create or replace function public.register_otp_attempt(p_digest text)
returns table(r_ok boolean, r_student uuid, r_election uuid)
language plpgsql security definer set search_path = '' as $$
declare c public.verification_challenges%rowtype;
begin
  select * into c from public.verification_challenges where challenge_digest = p_digest for update;
  if not found or c.consumed_at is not null or c.expires_at <= now() or c.attempts >= 5 then
    return query select false, null::uuid, null::uuid;
    return;
  end if;
  update public.verification_challenges set attempts = attempts + 1 where id = c.id;
  return query select true, c.student_id, c.election_id;
end $$;

-- One-time use: exactly one caller can flip consumed_at from null.
create or replace function public.consume_otp_challenge(p_digest text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  update public.verification_challenges set consumed_at = now()
   where challenge_digest = p_digest and consumed_at is null and expires_at > now();
  return found;
end $$;

-- ---------------------------------------------------------------------------
-- 5. Eligibility lookup: one query applies every rule, so callers cannot tell
--    WHY a student was rejected (anti-enumeration).
-- ---------------------------------------------------------------------------
create or replace function public.otp_candidate(
  p_election uuid, p_student_text text default null, p_student uuid default null
) returns table(c_student uuid, c_school uuid, c_email text, c_auth_user uuid)
language sql stable security definer set search_path = '' as $$
  select s.id, s.school_id, s.school_email, i.auth_user_id
    from public.elections e
    join public.students s on s.school_id = e.school_id
    join public.student_identities i on i.student_id = s.id and i.school_id = s.school_id
    join public.election_eligibility g on g.election_id = e.id and g.student_id = s.id and g.school_id = e.school_id
   where e.id = p_election
     and e.status = 'ongoing'
     and (e.starts_at is null or e.starts_at <= now())
     and (e.ends_at is null or e.ends_at > now())
     and s.enrollment_status = 'active'
     and g.eligible and not g.consumed
     and (p_student is not null or p_student_text is not null)
     and (p_student is null or s.id = p_student)
     and (p_student_text is null or lower(s.student_id) = lower(btrim(p_student_text)))
   limit 1
$$;

-- ---------------------------------------------------------------------------
-- 6. Session functions
-- ---------------------------------------------------------------------------
create or replace function public.issue_student_session(
  p_student uuid, p_election uuid, p_digest text, p_ttl_seconds integer
) returns uuid language plpgsql security definer set search_path = '' as $$
declare v uuid; sch uuid;
begin
  select school_id into sch from public.students where id = p_student;
  update public.student_verification_sessions set revoked_at = now()
   where student_id = p_student and election_id = p_election and revoked_at is null;
  insert into public.student_verification_sessions(token_hash, student_id, school_id, election_id, expires_at)
  values (p_digest, p_student, sch, p_election, now() + make_interval(secs => p_ttl_seconds))
  returning id into v;
  return v;
end $$;

-- Rotates the cookie token on identity confirmation; the old token stops working.
create or replace function public.confirm_student_session(
  p_old_digest text, p_new_digest text, p_ttl_seconds integer
) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  update public.student_verification_sessions
     set token_hash = p_new_digest,
         identity_confirmed_at = now(),
         expires_at = now() + make_interval(secs => p_ttl_seconds)
   where token_hash = p_old_digest and revoked_at is null and expires_at > now()
     and identity_confirmed_at is null;
  return found;
end $$;

create or replace function public.revoke_student_session(p_digest text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  update public.student_verification_sessions set revoked_at = now()
   where token_hash = p_digest and revoked_at is null;
  return found;
end $$;

-- ---------------------------------------------------------------------------
-- 7. Admin provisioning helper + housekeeping
-- ---------------------------------------------------------------------------
create or replace function public.auth_user_id_by_email(p_email text)
returns uuid language sql stable security definer set search_path = '' as $$
  select id from auth.users where lower(email) = lower(p_email) limit 1
$$;

-- Optional housekeeping; run manually or schedule with pg_cron.
create or replace function public.purge_student_verification_data()
returns void language sql security definer set search_path = '' as $$
  delete from public.student_rate_limits where window_started < now() - interval '1 day';
  delete from public.verification_challenges where expires_at < now() - interval '1 day';
  delete from public.student_verification_sessions where expires_at < now() - interval '1 day';
$$;

-- ---------------------------------------------------------------------------
-- 8. Lock-down: RLS on, no client policies, server (service_role) access only
-- ---------------------------------------------------------------------------
alter table public.student_identities            enable row level security;
alter table public.student_verification_sessions enable row level security;
alter table public.student_rate_limits           enable row level security;

revoke all on public.student_identities, public.student_verification_sessions,
              public.student_rate_limits from anon, authenticated;

revoke all on function
  public.hit_rate_limit(text, integer, integer, integer),
  public.create_otp_challenge(uuid, uuid, text, integer),
  public.register_otp_attempt(text),
  public.consume_otp_challenge(text),
  public.otp_candidate(uuid, text, uuid),
  public.issue_student_session(uuid, uuid, text, integer),
  public.confirm_student_session(text, text, integer),
  public.revoke_student_session(text),
  public.auth_user_id_by_email(text),
  public.purge_student_verification_data()
from public, anon, authenticated;

grant execute on function
  public.hit_rate_limit(text, integer, integer, integer),
  public.create_otp_challenge(uuid, uuid, text, integer),
  public.register_otp_attempt(text),
  public.consume_otp_challenge(text),
  public.otp_candidate(uuid, text, uuid),
  public.issue_student_session(uuid, uuid, text, integer),
  public.confirm_student_session(text, text, integer),
  public.revoke_student_session(text),
  public.auth_user_id_by_email(text),
  public.purge_student_verification_data(),
  public.reserve_student_otp(uuid, uuid)
to service_role;

-- Least-privilege table access for the server-side API (idempotent).
grant select, insert, update, delete on
  public.student_identities, public.student_verification_sessions to service_role;
grant select on
  public.students, public.elections, public.election_eligibility,
  public.admin_users, public.organizer_users, public.verification_challenges to service_role;
grant insert on public.audit_logs, public.security_events to service_role;

-- Phase 3 login reads the signed-in user's OWN staff row (RLS policy admin_self_read
-- limits it to id = auth.uid()). Without this table privilege the policy never runs and
-- login fails with "permission denied". Idempotent; safe if you already ran it by hand.
grant select on public.admin_users, public.organizer_users to authenticated;
