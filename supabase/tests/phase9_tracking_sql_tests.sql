-- Phase 9 vote-tracking SQL tests. FOR A DISPOSABLE / LOCAL DATABASE ONLY. Fictional data. Ends with ROLLBACK.
-- Usage: psql -q -v ON_ERROR_STOP=1 -d <disposable_db> -f phase9_tracking_sql_tests.sql
-- Prints a PASS/FAIL report and fails (non-zero exit) if any check fails.
\set ON_ERROR_STOP on
\o /dev/null
begin;
create temp table t_result(name text, ok boolean);
grant insert, select on t_result to public;
create or replace function pg_temp.check(n text, c boolean) returns void language plpgsql as $$
begin insert into t_result values (n, coalesce(c,false)); end $$;
create or replace function pg_temp.k(n int) returns bytea language sql immutable as $$
  select decode(lpad(to_hex(n), 64, '0'), 'hex') $$;
create or replace function pg_temp.ex(q text) returns text language plpgsql as $$
begin execute q; return 'OK'; exception when others then return sqlerrm; end $$;

-- ---------- fixtures (fictional). Triggers bypassed for setup only. ----------
set local session_replication_role = replica;
insert into public.schools(id,name) values ('10000000-0000-0000-0000-0000000000b1','Tracking School');
insert into public.students(id,school_id,student_id,full_name,school_email,enrollment_status) values
  ('21000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-0000000000b1','TRK-1','Voter One','t1@example.test','active'),
  ('21000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-0000000000b1','TRK-2','Voter Two','t2@example.test','active'),
  ('21000000-0000-0000-0000-000000000003','10000000-0000-0000-0000-0000000000b1','TRK-3','Voter Three','t3@example.test','active'),
  ('21000000-0000-0000-0000-000000000004','10000000-0000-0000-0000-0000000000b1','TRK-4','Voter Four','t4@example.test','active'),
  ('21000000-0000-0000-0000-000000000005','10000000-0000-0000-0000-0000000000b1','TRK-5','Voter Five','t5@example.test','active'),
  ('21000000-0000-0000-0000-000000000006','10000000-0000-0000-0000-0000000000b1','TRK-6','Voter Six (ineligible)','t6@example.test','active');
insert into public.elections(id,school_id,title,status,starts_at,ends_at) values
  ('31000000-0000-0000-0000-00000000e001','10000000-0000-0000-0000-0000000000b1','Open Election','ongoing', now()-interval '1 day', now()+interval '1 day'),
  ('31000000-0000-0000-0000-00000000e002','10000000-0000-0000-0000-0000000000b1','Closed Election','completed', now()-interval '3 day', now()-interval '2 day');
insert into public.election_positions(id,election_id,title,sort_order,min_selections,max_selections,allow_abstain) values
  ('41000000-0000-0000-0000-000000000001','31000000-0000-0000-0000-00000000e001','President',1,1,1,false);
insert into public.candidates(id,election_id,candidate_number,full_name,approval_status) values
  ('51000000-0000-0000-0000-00000000c001','31000000-0000-0000-0000-00000000e001',1,'Cand 1','approved'),
  ('51000000-0000-0000-0000-00000000c002','31000000-0000-0000-0000-00000000e001',2,'Cand 2','approved');
insert into public.candidate_positions(election_id,candidate_id,position_id) values
  ('31000000-0000-0000-0000-00000000e001','51000000-0000-0000-0000-00000000c001','41000000-0000-0000-0000-000000000001'),
  ('31000000-0000-0000-0000-00000000e001','51000000-0000-0000-0000-00000000c002','41000000-0000-0000-0000-000000000001');
insert into public.election_eligibility(election_id,school_id,student_id,eligible) values
  ('31000000-0000-0000-0000-00000000e001','10000000-0000-0000-0000-0000000000b1','21000000-0000-0000-0000-000000000001',true),
  ('31000000-0000-0000-0000-00000000e001','10000000-0000-0000-0000-0000000000b1','21000000-0000-0000-0000-000000000002',true),
  ('31000000-0000-0000-0000-00000000e001','10000000-0000-0000-0000-0000000000b1','21000000-0000-0000-0000-000000000003',true),
  ('31000000-0000-0000-0000-00000000e001','10000000-0000-0000-0000-0000000000b1','21000000-0000-0000-0000-000000000004',true),
  ('31000000-0000-0000-0000-00000000e001','10000000-0000-0000-0000-0000000000b1','21000000-0000-0000-0000-000000000005',true),
  ('31000000-0000-0000-0000-00000000e001','10000000-0000-0000-0000-0000000000b1','21000000-0000-0000-0000-000000000006',false),
  ('31000000-0000-0000-0000-00000000e002','10000000-0000-0000-0000-0000000000b1','21000000-0000-0000-0000-000000000001',true);
set local session_replication_role = origin;

create or replace function pg_temp.st(n int) returns text language sql as $$
  select status from public.phase9_vote_status('31000000-0000-0000-0000-00000000e001') where student_uuid = ('21000000-0000-0000-0000-00000000000' || n)::uuid $$;
create or replace function pg_temp.sid(n int) returns uuid language sql immutable as $$
  select ('21000000-0000-0000-0000-00000000000' || n)::uuid $$;
\set E1 '31000000-0000-0000-0000-00000000e001'
\set E2 '31000000-0000-0000-0000-00000000e002'

-- ---------- status before anyone votes ----------
select pg_temp.check('S1 eligible student with no ballot is not_voted', pg_temp.st(1) = 'not_voted');
select pg_temp.check('S2 ineligible student is not listed', pg_temp.st(6) is null);
select pg_temp.check('S3 list contains only the 5 eligible students', (select count(*) from public.phase9_vote_status(:'E1')) = 5);

-- ---------- issuance records a bucketed time ----------
select pg_temp.check('I1 claim succeeds', public.phase9_claim_ballot_token(:'E1', pg_temp.sid(1)));
select pg_temp.check('I2 issuance time is rounded down to a 10-minute bucket',
  (select ballot_issued_bucket <= now() and ballot_issued_bucket > now() - interval '10 minutes'
          and extract(second from ballot_issued_bucket) = 0 and (extract(minute from ballot_issued_bucket)::int % 10) = 0
     from public.election_eligibility where election_id = :'E1' and student_id = pg_temp.sid(1)));
select pg_temp.check('I3 a freshly issued student is in_progress', pg_temp.st(1) = 'in_progress');

-- ---------- completion ----------
select pg_temp.check('C1 submit one ballot for student 1', pg_temp.ex($q$select public.phase9_submit_ballot('31000000-0000-0000-0000-00000000e001', pg_temp.k(1),
  '[{"position_id":"41000000-0000-0000-0000-000000000001","candidate_ids":["51000000-0000-0000-0000-00000000c001"]}]')$q$) = 'OK');
select pg_temp.check('C2 completion is accepted for an issued student', public.phase9_complete_ballot(:'E1', pg_temp.sid(1)));
select pg_temp.check('C3 completing twice is a no-op (false)', not public.phase9_complete_ballot(:'E1', pg_temp.sid(1)));
select pg_temp.check('C4 completion refused for a student who was never issued', not public.phase9_complete_ballot(:'E1', pg_temp.sid(2)));
select pg_temp.check('C5 completion refused for an ineligible student', not public.phase9_complete_ballot(:'E1', pg_temp.sid(6)));
select pg_temp.check('C6 completed student shows complete', pg_temp.st(1) = 'complete');

-- ---------- failed detection ----------
select pg_temp.check('F1 claim student 3', public.phase9_claim_ballot_token(:'E1', pg_temp.sid(3)));
select pg_temp.check('F2 claim student 4', public.phase9_claim_ballot_token(:'E1', pg_temp.sid(4)));
select pg_temp.check('F3 claim student 5', public.phase9_claim_ballot_token(:'E1', pg_temp.sid(5)));
update public.election_eligibility set ballot_issued_bucket = now() - interval '2 hours'
 where election_id = :'E1' and student_id in (pg_temp.sid(3));
update public.election_eligibility set ballot_issued_bucket = null   -- legacy row from before this migration
 where election_id = :'E1' and student_id in (pg_temp.sid(4));
select pg_temp.check('F4 issued over 40 minutes ago with no confirmation is failed', pg_temp.st(3) = 'failed');
select pg_temp.check('F5 issued with no recorded time (legacy) is failed', pg_temp.st(4) = 'failed');
select pg_temp.check('F6 recently issued student is still in_progress', pg_temp.st(5) = 'in_progress');

-- ---------- clear: safe case (ballots = confirmations = 1) ----------
select pg_temp.check('K1 in-progress student cannot be cleared', public.phase9_clear_failed_ballot(:'E1', pg_temp.sid(5), false) = 'not_failed');
select pg_temp.check('K2 not-voted student cannot be cleared', public.phase9_clear_failed_ballot(:'E1', pg_temp.sid(2), false) = 'not_failed');
select pg_temp.check('K3 completed student cannot be cleared', public.phase9_clear_failed_ballot(:'E1', pg_temp.sid(1), true) = 'already_complete');
select pg_temp.check('K4 summary says clearing is safe when ballots equal confirmations',
  (public.phase9_vote_summary(:'E1')->>'clear_is_safe')::boolean and (public.phase9_vote_summary(:'E1')->>'unconfirmed_ballots')::int = 0);
select pg_temp.check('K5 failed student is cleared without force when safe', public.phase9_clear_failed_ballot(:'E1', pg_temp.sid(3), false) = 'cleared');
select pg_temp.check('K6 cleared student is back to not_voted with a clear count of 1',
  pg_temp.st(3) = 'not_voted' and (select ballot_clear_count = 1 and ballot_issued_bucket is null and not ballot_token_issued and not ballot_completed
     from public.election_eligibility where election_id = :'E1' and student_id = pg_temp.sid(3)));
select pg_temp.check('K7 clearing leaves ballots untouched (still 1)', (select count(*) from public.ballots where election_id = :'E1') = 1);
select pg_temp.check('K8 cleared student can be issued a new ballot', public.phase9_claim_ballot_token(:'E1', pg_temp.sid(3)));
select pg_temp.check('K9 the cleared student gets a fresh in_progress state', pg_temp.st(3) = 'in_progress');

-- ---------- clear: risky case (an unconfirmed ballot exists) ----------
select pg_temp.check('R1 submit a second ballot that is never confirmed', pg_temp.ex($q$select public.phase9_submit_ballot('31000000-0000-0000-0000-00000000e001', pg_temp.k(2),
  '[{"position_id":"41000000-0000-0000-0000-000000000001","candidate_ids":["51000000-0000-0000-0000-00000000c002"]}]')$q$) = 'OK');
select pg_temp.check('R2 summary now reports 1 unconfirmed ballot and clearing not safe',
  (public.phase9_vote_summary(:'E1')->>'unconfirmed_ballots')::int = 1 and not (public.phase9_vote_summary(:'E1')->>'clear_is_safe')::boolean);
select pg_temp.check('R3 organizer-style clear (no force) is refused', public.phase9_clear_failed_ballot(:'E1', pg_temp.sid(4), false) = 'needs_admin_review');
select pg_temp.check('R4 the refused clear changed nothing', pg_temp.st(4) = 'failed' and (select ballot_clear_count = 0 from public.election_eligibility where election_id = :'E1' and student_id = pg_temp.sid(4)));
select pg_temp.check('R5 a forced (Super Admin) clear succeeds', public.phase9_clear_failed_ballot(:'E1', pg_temp.sid(4), true) = 'cleared');
select pg_temp.check('R6 forced clear returns the student to not_voted', pg_temp.st(4) = 'not_voted');

-- ---------- other refusals ----------
select pg_temp.check('X1 clear on a completed election is refused', public.phase9_clear_failed_ballot(:'E2', pg_temp.sid(1), true) = 'election_closed');
select pg_temp.check('X2 unknown student is not_found', public.phase9_clear_failed_ballot(:'E1', '99999999-0000-0000-0000-000000000009', true) = 'not_found');
select pg_temp.check('X3 unknown election is not_found', public.phase9_clear_failed_ballot('99999999-0000-0000-0000-00000000e009', pg_temp.sid(1), true) = 'not_found');
select pg_temp.check('X4 ineligible student is not_found', public.phase9_clear_failed_ballot(:'E1', pg_temp.sid(6), true) = 'not_found');

-- ---------- summary numbers ----------
select pg_temp.check('M1 summary totals add up to the eligible count',
  (select (s->>'not_voted')::int + (s->>'in_progress')::int + (s->>'failed')::int + (s->>'complete')::int = (s->>'eligible')::int
     from (select public.phase9_vote_summary(:'E1') s) q));
select pg_temp.check('M2 summary: 1 complete, 2 ballots accepted, 2 clears recorded',
  (select (s->>'complete')::int = 1 and (s->>'ballots_accepted')::int = 2 and (s->>'times_cleared')::int = 2
     from (select public.phase9_vote_summary(:'E1') s) q));

-- ---------- privileges ----------
select pg_temp.check('G1 anon cannot execute any tracking function',
  not has_function_privilege('anon','public.phase9_complete_ballot(uuid,uuid)','execute')
  and not has_function_privilege('anon','public.phase9_vote_status(uuid)','execute')
  and not has_function_privilege('anon','public.phase9_vote_summary(uuid)','execute')
  and not has_function_privilege('anon','public.phase9_clear_failed_ballot(uuid,uuid,boolean)','execute'));
select pg_temp.check('G2 authenticated cannot execute any tracking function',
  not has_function_privilege('authenticated','public.phase9_complete_ballot(uuid,uuid)','execute')
  and not has_function_privilege('authenticated','public.phase9_vote_status(uuid)','execute')
  and not has_function_privilege('authenticated','public.phase9_vote_summary(uuid)','execute')
  and not has_function_privilege('authenticated','public.phase9_clear_failed_ballot(uuid,uuid,boolean)','execute'));
select pg_temp.check('G3 service_role can execute all tracking functions',
  has_function_privilege('service_role','public.phase9_complete_ballot(uuid,uuid)','execute')
  and has_function_privilege('service_role','public.phase9_vote_status(uuid)','execute')
  and has_function_privilege('service_role','public.phase9_vote_summary(uuid)','execute')
  and has_function_privilege('service_role','public.phase9_clear_failed_ballot(uuid,uuid,boolean)','execute')
  and has_function_privilege('service_role','public.phase9_claim_ballot_token(uuid,uuid)','execute'));
select pg_temp.check('G4 claim is still closed to anon and authenticated',
  not has_function_privilege('anon','public.phase9_claim_ballot_token(uuid,uuid)','execute')
  and not has_function_privilege('authenticated','public.phase9_claim_ballot_token(uuid,uuid)','execute'));

-- ---------- privacy: ballots still carry no student link ----------
select pg_temp.check('P1 ballot tables still have no student, user, session, issuance or completion columns',
  not exists (select 1 from information_schema.columns c
               where c.table_schema = 'public' and c.table_name in ('ballots','ballot_selections','spent_ballot_tokens')
                 and (c.column_name ~* '(student|user|session|issued|complet|eligib|bucket|clear)')));
select pg_temp.check('P2 the status list exposes no ballot or token data',
  (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'phase9_vote_status'
      and pg_get_function_result(p.oid) !~* '(ballot_id|token|selection|candidate)') = 1);
select pg_temp.check('P3 no foreign key from ballot tables to students or eligibility',
  not exists (select 1 from information_schema.table_constraints tc
      join information_schema.constraint_column_usage ccu on ccu.constraint_name = tc.constraint_name
     where tc.table_name in ('ballots','ballot_selections','spent_ballot_tokens') and tc.constraint_type = 'FOREIGN KEY'
       and ccu.table_name in ('students','election_eligibility')));

\o
select (case when ok then 'PASS' else 'FAIL' end) as result, name from t_result order by name;
select count(*) filter (where ok) as passed, count(*) filter (where not ok) as failed from t_result;
do $$ begin if exists (select 1 from t_result where not ok) then raise exception 'Phase 9 tracking SQL tests FAILED'; end if; end $$;
rollback;
