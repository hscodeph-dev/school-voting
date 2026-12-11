-- Phase 7 SQL tests. FOR A DISPOSABLE / LOCAL DATABASE ONLY.
-- It inserts fictional rows (including fake auth.users) and ends with ROLLBACK,
-- so nothing is kept. Do NOT run this against a production project.
-- Usage:  psql -v ON_ERROR_STOP=1 -d <disposable_db> -f phase7_local_sql_tests.sql
\set ON_ERROR_STOP on
\o /dev/null
begin;

create temp table t_result(name text, ok boolean);
create or replace function pg_temp.check(n text, c boolean) returns void language plpgsql as $$
begin insert into t_result values (n, coalesce(c,false)); end $$;

-- ---------- fixtures (fictional) ----------
insert into auth.users(id,email) values
  ('00000000-0000-0000-0000-0000000000a1','stud1@example.test'),
  ('00000000-0000-0000-0000-0000000000a2','stud2@example.test'),
  ('00000000-0000-0000-0000-0000000000a3','stud3@example.test'),
  ('00000000-0000-0000-0000-0000000000a4','stud4@example.test'),
  ('00000000-0000-0000-0000-0000000000a5','stud5@example.test'),
  ('00000000-0000-0000-0000-0000000000ad','admin@example.test');
insert into public.schools(id,name) values ('10000000-0000-0000-0000-000000000001','Test School');
insert into public.students(id,school_id,student_id,full_name,school_email,enrollment_status) values
  ('20000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','TEST-0001','Student One','stud1@example.test','active'),
  ('20000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000001','TEST-0002','Student Two (inactive)','stud2@example.test','inactive'),
  ('20000000-0000-0000-0000-000000000003','10000000-0000-0000-0000-000000000001','TEST-0003','Student Three (ineligible)','stud3@example.test','active'),
  ('20000000-0000-0000-0000-000000000004','10000000-0000-0000-0000-000000000001','TEST-0004','Student Four (already voted)','stud4@example.test','active'),
  ('20000000-0000-0000-0000-000000000005','10000000-0000-0000-0000-000000000001','TEST-0005','Student Five (no identity)','stud5@example.test','active');
insert into public.elections(id,school_id,title,status) values
  ('30000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','Ongoing Election','ongoing'),
  ('30000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000001','Scheduled Election','scheduled');
insert into public.election_eligibility(election_id,school_id,student_id,eligible,consumed)
select '30000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001',id,
       (right(student_id,1) <> '3'), (right(student_id,1) = '4')
  from public.students;
insert into public.election_eligibility(election_id,school_id,student_id,eligible)
values ('30000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000001',true);
-- identities for students 1-4 (student 5 deliberately not provisioned)
insert into public.student_identities(student_id,school_id,auth_user_id)
select ('20000000-0000-0000-0000-00000000000'||n)::uuid,'10000000-0000-0000-0000-000000000001',('00000000-0000-0000-0000-0000000000a'||n)::uuid
  from generate_series(1,4) n;

-- ---------- T1 generic rate limiter ----------
select pg_temp.check('T1a 3 hits allowed (no cooldown)',
  (select public.hit_rate_limit('k1',3,3600,0) and public.hit_rate_limit('k1',3,3600,0) and public.hit_rate_limit('k1',3,3600,0)));
select pg_temp.check('T1b 4th hit blocked', not public.hit_rate_limit('k1',3,3600,0));
select pg_temp.check('T1c cooldown blocks immediate repeat',
  public.hit_rate_limit('k2',3,3600,60) and not public.hit_rate_limit('k2',3,3600,60));
update public.student_rate_limits set window_started = now() - interval '2 hours' where key='k1';
select pg_temp.check('T1d window reset allows again', public.hit_rate_limit('k1',3,3600,0));

-- ---------- T2 existing reserve_student_otp (60s cooldown, 3/hour) ----------
select pg_temp.check('T2a first OTP request allowed', public.reserve_student_otp('20000000-0000-0000-0000-000000000001','30000000-0000-0000-0000-000000000001'));
select pg_temp.check('T2b immediate resend blocked (60s cooldown)', not public.reserve_student_otp('20000000-0000-0000-0000-000000000001','30000000-0000-0000-0000-000000000001'));
update public.student_otp_rate_limits set last_requested_at = now() - interval '61 seconds';
select pg_temp.check('T2c resend after cooldown allowed', public.reserve_student_otp('20000000-0000-0000-0000-000000000001','30000000-0000-0000-0000-000000000001'));
update public.student_otp_rate_limits set last_requested_at = now() - interval '61 seconds';
select pg_temp.check('T2d third request allowed', public.reserve_student_otp('20000000-0000-0000-0000-000000000001','30000000-0000-0000-0000-000000000001'));
update public.student_otp_rate_limits set last_requested_at = now() - interval '61 seconds';
select pg_temp.check('T2e fourth request in the hour blocked', not public.reserve_student_otp('20000000-0000-0000-0000-000000000001','30000000-0000-0000-0000-000000000001'));

-- ---------- T3 eligibility rules (otp_candidate) ----------
select pg_temp.check('T3a valid student is a candidate', (select count(*) from public.otp_candidate('30000000-0000-0000-0000-000000000001','TEST-0001')) = 1);
select pg_temp.check('T3b student id is case/space tolerant', (select count(*) from public.otp_candidate('30000000-0000-0000-0000-000000000001','  test-0001 ')) = 1);
select pg_temp.check('T3c unknown student id rejected', (select count(*) from public.otp_candidate('30000000-0000-0000-0000-000000000001','NOPE-9999')) = 0);
select pg_temp.check('T3d inactive student rejected', (select count(*) from public.otp_candidate('30000000-0000-0000-0000-000000000001','TEST-0002')) = 0);
select pg_temp.check('T3e ineligible student rejected', (select count(*) from public.otp_candidate('30000000-0000-0000-0000-000000000001','TEST-0003')) = 0);
select pg_temp.check('T3f already-voted (consumed) rejected', (select count(*) from public.otp_candidate('30000000-0000-0000-0000-000000000001','TEST-0004')) = 0);
select pg_temp.check('T3g unprovisioned student rejected', (select count(*) from public.otp_candidate('30000000-0000-0000-0000-000000000001','TEST-0005')) = 0);
select pg_temp.check('T3h non-ongoing election rejected', (select count(*) from public.otp_candidate('30000000-0000-0000-0000-000000000002','TEST-0001')) = 0);
select pg_temp.check('T3i unknown election rejected', (select count(*) from public.otp_candidate(gen_random_uuid(),'TEST-0001')) = 0);
select pg_temp.check('T3j no identifier supplied rejected', (select count(*) from public.otp_candidate('30000000-0000-0000-0000-000000000001')) = 0);
select pg_temp.check('T3k lookup by uuid works', (select count(*) from public.otp_candidate('30000000-0000-0000-0000-000000000001',null,'20000000-0000-0000-0000-000000000001')) = 1);
update public.elections set ends_at = now() - interval '1 minute', starts_at = now() - interval '1 day' where id='30000000-0000-0000-0000-000000000001';
select pg_temp.check('T3l ended election rejected', (select count(*) from public.otp_candidate('30000000-0000-0000-0000-000000000001','TEST-0001')) = 0);
update public.elections set ends_at = null, starts_at = null where id='30000000-0000-0000-0000-000000000001';

-- ---------- T4 attempts, one-time use, replay, expiry ----------
select public.create_otp_challenge('20000000-0000-0000-0000-000000000001','30000000-0000-0000-0000-000000000001','dg-A',300);
select pg_temp.check('T4a attempts 1-5 granted',
  (select bool_and(r_ok) from (select (public.register_otp_attempt('dg-A')).r_ok from generate_series(1,5)) x));
select pg_temp.check('T4b 6th attempt denied', not (select r_ok from public.register_otp_attempt('dg-A')));
select pg_temp.check('T4c unknown digest denied', not (select r_ok from public.register_otp_attempt('does-not-exist')));
select public.create_otp_challenge('20000000-0000-0000-0000-000000000001','30000000-0000-0000-0000-000000000001','dg-B',300);
select pg_temp.check('T4d new challenge closes the older one', not (select r_ok from public.register_otp_attempt('dg-A')));
select pg_temp.check('T4e new challenge usable and bound to student+election',
  (select r_ok and r_student='20000000-0000-0000-0000-000000000001' and r_election='30000000-0000-0000-0000-000000000001' from public.register_otp_attempt('dg-B')));
select pg_temp.check('T4f consume succeeds once', public.consume_otp_challenge('dg-B'));
select pg_temp.check('T4g replay: second consume fails', not public.consume_otp_challenge('dg-B'));
select pg_temp.check('T4h consumed challenge cannot be attempted again', not (select r_ok from public.register_otp_attempt('dg-B')));
select public.create_otp_challenge('20000000-0000-0000-0000-000000000001','30000000-0000-0000-0000-000000000001','dg-C',300);
update public.verification_challenges set expires_at = now() - interval '1 second' where challenge_digest='dg-C';
select pg_temp.check('T4i expired challenge denied', not (select r_ok from public.register_otp_attempt('dg-C')));
select pg_temp.check('T4j expired challenge cannot be consumed', not public.consume_otp_challenge('dg-C'));
select pg_temp.check('T4k no plaintext OTP column exists',
  not exists(select 1 from information_schema.columns where table_name='verification_challenges' and column_name in ('code','otp','token','otp_code')));

-- ---------- T5 staff / student identity separation ----------
do $$ begin
  begin
    insert into public.admin_users(id,school_id,username,full_name,active)
    values ('00000000-0000-0000-0000-0000000000ad','10000000-0000-0000-0000-000000000001','adm','Admin',true);
  exception when others then raise exception 'fixture admin failed: %', sqlerrm; end;
end $$;
do $$ declare a boolean := false; b boolean := false; begin
  begin insert into public.student_identities(student_id,school_id,auth_user_id)
        values ('20000000-0000-0000-0000-000000000005','10000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-0000000000ad');
  exception when others then a := true; end;
  begin insert into public.admin_users(id,school_id,username,full_name,active)
        values ('00000000-0000-0000-0000-0000000000a1','10000000-0000-0000-0000-000000000001','adm2','X',true);
  exception when others then b := true; end;
  perform pg_temp.check('T5b staff account rejected as student identity', a);
  perform pg_temp.check('T5c student account rejected as admin', b);
end $$;
do $$ declare c boolean := false; begin
  begin insert into public.student_identities(student_id,school_id,auth_user_id)
        values ('20000000-0000-0000-0000-000000000005','10000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-0000000000a1');
  exception when others then c := true; end;
  perform pg_temp.check('T5d one auth user cannot map to two students', c);
end $$;

-- ---------- T6 sessions ----------
select public.issue_student_session('20000000-0000-0000-0000-000000000001','30000000-0000-0000-0000-000000000001','s-1',900);
select pg_temp.check('T6a confirm rotates token once', public.confirm_student_session('s-1','s-2',900));
select pg_temp.check('T6b old token no longer confirms (replay)', not public.confirm_student_session('s-1','s-3',900));
select pg_temp.check('T6c confirmed session cannot be confirmed again', not public.confirm_student_session('s-2','s-4',900));
select pg_temp.check('T6d confirmed flag stored', (select identity_confirmed_at is not null from public.student_verification_sessions where token_hash='s-2'));
select public.issue_student_session('20000000-0000-0000-0000-000000000001','30000000-0000-0000-0000-000000000001','s-5',900);
select pg_temp.check('T6e issuing a new session revokes the previous one',
  (select revoked_at is not null from public.student_verification_sessions where token_hash='s-2'));
select pg_temp.check('T6f revoke works once', public.revoke_student_session('s-5') and not public.revoke_student_session('s-5'));
select public.issue_student_session('20000000-0000-0000-0000-000000000001','30000000-0000-0000-0000-000000000001','s-6',900);
update public.student_verification_sessions set created_at = now() - interval '1 hour', expires_at = now() - interval '1 second' where token_hash='s-6';
select pg_temp.check('T6g expired session cannot be confirmed', not public.confirm_student_session('s-6','s-7',900));

-- ---------- T7 lock-down: browser roles cannot touch the new objects ----------
do $$ declare r text; ok boolean; begin
  foreach r in array array['anon','authenticated'] loop
    ok := false;
    begin execute format('set local role %I', r); perform 1 from public.student_identities limit 1;
    exception when insufficient_privilege then ok := true; end;
    reset role; perform pg_temp.check('T7 '||r||' cannot read student_identities', ok);
    ok := false;
    begin execute format('set local role %I', r); perform 1 from public.student_verification_sessions limit 1;
    exception when insufficient_privilege then ok := true; end;
    reset role; perform pg_temp.check('T7 '||r||' cannot read verification sessions', ok);
    ok := false;
    begin execute format('set local role %I', r); perform public.hit_rate_limit('x',1,1,0);
    exception when insufficient_privilege then ok := true; end;
    reset role; perform pg_temp.check('T7 '||r||' cannot call hit_rate_limit', ok);
    ok := false;
    begin execute format('set local role %I', r); perform public.otp_candidate('30000000-0000-0000-0000-000000000001','TEST-0001');
    exception when insufficient_privilege then ok := true; end;
    reset role; perform pg_temp.check('T7 '||r||' cannot call otp_candidate', ok);
    ok := false;
    begin execute format('set local role %I', r); perform 1 from public.verification_challenges limit 1;
    exception when insufficient_privilege then ok := true; end;
    reset role; perform pg_temp.check('T7 '||r||' cannot read verification_challenges', ok);
  end loop;
end $$;
do $$ declare ok boolean := false; begin
  begin set local role service_role; perform public.hit_rate_limit('svc',5,60,0); perform 1 from public.student_identities limit 1; ok := true;
  exception when others then ok := false; end;
  reset role; perform pg_temp.check('T7 service_role can use the new objects', ok);
end $$;

-- ---------- report ----------
\o
select (case when ok then 'PASS' else 'FAIL' end) as result, name from t_result order by name;
select count(*) filter (where ok) as passed, count(*) filter (where not ok) as failed from t_result;
do $$ begin if exists (select 1 from t_result where not ok) then raise exception 'Phase 7 SQL tests FAILED'; end if; end $$;
rollback;
