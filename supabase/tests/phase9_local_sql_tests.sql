-- Phase 9 SQL tests. FOR A DISPOSABLE / LOCAL DATABASE ONLY. Fictional data. Ends with ROLLBACK.
-- Usage: psql -q -v ON_ERROR_STOP=1 -d <disposable_db> -f phase9_local_sql_tests.sql
\set ON_ERROR_STOP on
\o /dev/null
begin;
create temp table t_result(name text, ok boolean);
grant insert, select on t_result to public;
create or replace function pg_temp.check(n text, c boolean) returns void language plpgsql as $$
begin insert into t_result values (n, coalesce(c,false)); end $$;
-- runs a statement; returns 'OK' or the error message
create or replace function pg_temp.ex(q text) returns text language plpgsql as $$
begin execute q; return 'OK'; exception when others then return sqlerrm; end $$;
-- 32-byte token key from an integer
create or replace function pg_temp.k(n int) returns bytea language sql immutable as $$
  select decode(lpad(to_hex(n), 64, '0'), 'hex') $$;

-- ---------- fixtures (fictional). Triggers bypassed for setup only. ----------
set local session_replication_role = replica;
insert into public.schools(id,name) values ('10000000-0000-0000-0000-0000000000a1','Ballot School');
insert into public.students(id,school_id,student_id,full_name,school_email,enrollment_status) values
  ('20000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-0000000000a1','BAL-1','Voter One','v1@example.test','active'),
  ('20000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-0000000000a1','BAL-2','Voter Two','v2@example.test','active'),
  ('20000000-0000-0000-0000-000000000003','10000000-0000-0000-0000-0000000000a1','BAL-3','Voter Three','v3@example.test','active');
insert into public.elections(id,school_id,title,status,starts_at,ends_at) values
  ('30000000-0000-0000-0000-00000000e001','10000000-0000-0000-0000-0000000000a1','Open Election','ongoing', now()-interval '1 day', now()+interval '1 day'),
  ('30000000-0000-0000-0000-00000000e002','10000000-0000-0000-0000-0000000000a1','Scheduled Election','scheduled', now()+interval '2 day', now()+interval '3 day');
-- positions of E1: P1 required single; P2 optional up to 2; P3 abstention permitted
insert into public.election_positions(id,election_id,title,sort_order,min_selections,max_selections,allow_abstain) values
  ('40000000-0000-0000-0000-000000000001','30000000-0000-0000-0000-00000000e001','President',1,1,1,false),
  ('40000000-0000-0000-0000-000000000002','30000000-0000-0000-0000-00000000e001','Grade Rep',2,0,2,false),
  ('40000000-0000-0000-0000-000000000003','30000000-0000-0000-0000-00000000e001','Auditor',3,1,1,true);
insert into public.election_positions(id,election_id,title,sort_order,min_selections,max_selections,allow_abstain) values
  ('40000000-0000-0000-0000-000000000021','30000000-0000-0000-0000-00000000e002','Other Pos',1,1,1,false);
-- candidates of E1 (c3 disqualified) and one candidate of E2
insert into public.candidates(id,election_id,candidate_number,full_name,approval_status) values
  ('50000000-0000-0000-0000-00000000c001','30000000-0000-0000-0000-00000000e001',1,'Cand 1','approved'),
  ('50000000-0000-0000-0000-00000000c002','30000000-0000-0000-0000-00000000e001',2,'Cand 2','approved'),
  ('50000000-0000-0000-0000-00000000c003','30000000-0000-0000-0000-00000000e001',3,'Cand 3 (disqualified)','disqualified'),
  ('50000000-0000-0000-0000-00000000c004','30000000-0000-0000-0000-00000000e001',4,'Cand 4','approved'),
  ('50000000-0000-0000-0000-00000000c005','30000000-0000-0000-0000-00000000e001',5,'Cand 5','approved'),
  ('50000000-0000-0000-0000-00000000c006','30000000-0000-0000-0000-00000000e001',6,'Cand 6','approved'),
  ('50000000-0000-0000-0000-00000000c007','30000000-0000-0000-0000-00000000e001',7,'Cand 7','approved'),
  ('50000000-0000-0000-0000-00000000c008','30000000-0000-0000-0000-00000000e002',1,'Cand E2','approved');
insert into public.candidate_positions(election_id,candidate_id,position_id) values
  ('30000000-0000-0000-0000-00000000e001','50000000-0000-0000-0000-00000000c001','40000000-0000-0000-0000-000000000001'),
  ('30000000-0000-0000-0000-00000000e001','50000000-0000-0000-0000-00000000c002','40000000-0000-0000-0000-000000000001'),
  ('30000000-0000-0000-0000-00000000e001','50000000-0000-0000-0000-00000000c003','40000000-0000-0000-0000-000000000001'),
  ('30000000-0000-0000-0000-00000000e001','50000000-0000-0000-0000-00000000c004','40000000-0000-0000-0000-000000000002'),
  ('30000000-0000-0000-0000-00000000e001','50000000-0000-0000-0000-00000000c005','40000000-0000-0000-0000-000000000002'),
  ('30000000-0000-0000-0000-00000000e001','50000000-0000-0000-0000-00000000c006','40000000-0000-0000-0000-000000000002'),
  ('30000000-0000-0000-0000-00000000e001','50000000-0000-0000-0000-00000000c007','40000000-0000-0000-0000-000000000003'),
  ('30000000-0000-0000-0000-00000000e002','50000000-0000-0000-0000-00000000c008','40000000-0000-0000-0000-000000000021');
-- eligibility: v1 and v2 eligible in E1; v3 ineligible; v1 eligible in scheduled E2
insert into public.election_eligibility(election_id,school_id,student_id,eligible) values
  ('30000000-0000-0000-0000-00000000e001','10000000-0000-0000-0000-0000000000a1','20000000-0000-0000-0000-000000000001',true),
  ('30000000-0000-0000-0000-00000000e001','10000000-0000-0000-0000-0000000000a1','20000000-0000-0000-0000-000000000002',true),
  ('30000000-0000-0000-0000-00000000e001','10000000-0000-0000-0000-0000000000a1','20000000-0000-0000-0000-000000000003',false),
  ('30000000-0000-0000-0000-00000000e002','10000000-0000-0000-0000-0000000000a1','20000000-0000-0000-0000-000000000001',true);
set local session_replication_role = origin;

-- ---------- issuance (claim) ----------
select pg_temp.check('I1 eligible student claims a token', public.phase9_claim_ballot_token('30000000-0000-0000-0000-00000000e001','20000000-0000-0000-0000-000000000001'));
select pg_temp.check('I2 claim sets the issuance flag', (select ballot_token_issued from public.election_eligibility where election_id='30000000-0000-0000-0000-00000000e001' and student_id='20000000-0000-0000-0000-000000000001'));
select pg_temp.check('I3 second claim for same student/election refused', not public.phase9_claim_ballot_token('30000000-0000-0000-0000-00000000e001','20000000-0000-0000-0000-000000000001'));
select pg_temp.check('I4 ineligible student refused', not public.phase9_claim_ballot_token('30000000-0000-0000-0000-00000000e001','20000000-0000-0000-0000-000000000003'));
select pg_temp.check('I5 claim refused for a scheduled (not open) election', not public.phase9_claim_ballot_token('30000000-0000-0000-0000-00000000e002','20000000-0000-0000-0000-000000000001'));
select pg_temp.check('I6 unknown student refused', not public.phase9_claim_ballot_token('30000000-0000-0000-0000-00000000e001','20000000-0000-0000-0000-0000000000ff'));
select pg_temp.check('I7 claiming does not set the Phase 7 consumed (voted) flag', (select not consumed from public.election_eligibility where election_id='30000000-0000-0000-0000-00000000e001' and student_id='20000000-0000-0000-0000-000000000001'));

-- ---------- ballot submission: valid ballots ----------
select pg_temp.check('B1 valid ballot is accepted',
  pg_temp.ex($q$select public.phase9_submit_ballot('30000000-0000-0000-0000-00000000e001', pg_temp.k(1),
    '[{"position_id":"40000000-0000-0000-0000-000000000001","candidate_ids":["50000000-0000-0000-0000-00000000c001"]},
      {"position_id":"40000000-0000-0000-0000-000000000002","candidate_ids":["50000000-0000-0000-0000-00000000c004","50000000-0000-0000-0000-00000000c005"]},
      {"position_id":"40000000-0000-0000-0000-000000000003","candidate_ids":["50000000-0000-0000-0000-00000000c007"]}]')$q$) = 'OK');
select pg_temp.check('B2 accepted ballot stores one ballot with four selections',
  (select count(*) from public.ballots where election_id='30000000-0000-0000-0000-00000000e001') = 1
  and (select count(*) from public.ballot_selections where election_id='30000000-0000-0000-0000-00000000e001') = 4);
select pg_temp.check('B3 replaying the same token is refused (token_spent)',
  pg_temp.ex($q$select public.phase9_submit_ballot('30000000-0000-0000-0000-00000000e001', pg_temp.k(1),
    '[{"position_id":"40000000-0000-0000-0000-000000000001","candidate_ids":["50000000-0000-0000-0000-00000000c002"]}]')$q$) like '%token_spent%');
select pg_temp.check('B4 replay left no extra ballot', (select count(*) from public.ballots where election_id='30000000-0000-0000-0000-00000000e001') = 1);
select pg_temp.check('B5 token of wrong length refused',
  pg_temp.ex($q$select public.phase9_submit_ballot('30000000-0000-0000-0000-00000000e001', '\x0102'::bytea,
    '[{"position_id":"40000000-0000-0000-0000-000000000001","candidate_ids":["50000000-0000-0000-0000-00000000c001"]}]')$q$) like '%invalid_token%');
select pg_temp.check('B6 abstention on an abstain-permitted position with blank optional position is accepted',
  pg_temp.ex($q$select public.phase9_submit_ballot('30000000-0000-0000-0000-00000000e001', pg_temp.k(4),
    '[{"position_id":"40000000-0000-0000-0000-000000000001","candidate_ids":["50000000-0000-0000-0000-00000000c002"]}]')$q$) = 'OK');

-- ---------- ballot submission: invalid ballots (must all be refused and leave no trace) ----------
select pg_temp.check('V1 too many selections refused',
  pg_temp.ex($q$select public.phase9_submit_ballot('30000000-0000-0000-0000-00000000e001', pg_temp.k(2),
    '[{"position_id":"40000000-0000-0000-0000-000000000001","candidate_ids":["50000000-0000-0000-0000-00000000c001"]},{"position_id":"40000000-0000-0000-0000-000000000002","candidate_ids":["50000000-0000-0000-0000-00000000c004","50000000-0000-0000-0000-00000000c005","50000000-0000-0000-0000-00000000c006"]}]')$q$) like '%too_many_selections%');
select pg_temp.check('V2 refused ballot does not spend its token', not exists(select 1 from public.spent_ballot_tokens where token_key = pg_temp.k(2)));
select pg_temp.check('V3 required position left blank refused',
  pg_temp.ex($q$select public.phase9_submit_ballot('30000000-0000-0000-0000-00000000e001', pg_temp.k(3),
    '[{"position_id":"40000000-0000-0000-0000-000000000002","candidate_ids":["50000000-0000-0000-0000-00000000c004"]}]')$q$) like '%required_position%');
select pg_temp.check('V4 duplicate candidate within a position refused',
  pg_temp.ex($q$select public.phase9_submit_ballot('30000000-0000-0000-0000-00000000e001', pg_temp.k(5),
    '[{"position_id":"40000000-0000-0000-0000-000000000001","candidate_ids":["50000000-0000-0000-0000-00000000c001"]},{"position_id":"40000000-0000-0000-0000-000000000002","candidate_ids":["50000000-0000-0000-0000-00000000c004","50000000-0000-0000-0000-00000000c004"]}]')$q$) like '%duplicate_candidate%');
select pg_temp.check('V5 disqualified candidate refused',
  pg_temp.ex($q$select public.phase9_submit_ballot('30000000-0000-0000-0000-00000000e001', pg_temp.k(6),
    '[{"position_id":"40000000-0000-0000-0000-000000000001","candidate_ids":["50000000-0000-0000-0000-00000000c003"]}]')$q$) like '%invalid_candidate%');
select pg_temp.check('V6 candidate assigned to another position refused',
  pg_temp.ex($q$select public.phase9_submit_ballot('30000000-0000-0000-0000-00000000e001', pg_temp.k(7),
    '[{"position_id":"40000000-0000-0000-0000-000000000001","candidate_ids":["50000000-0000-0000-0000-00000000c004"]}]')$q$) like '%invalid_candidate%');
select pg_temp.check('V7 candidate from another election refused',
  pg_temp.ex($q$select public.phase9_submit_ballot('30000000-0000-0000-0000-00000000e001', pg_temp.k(8),
    '[{"position_id":"40000000-0000-0000-0000-000000000001","candidate_ids":["50000000-0000-0000-0000-00000000c008"]}]')$q$) like '%invalid_candidate%');
select pg_temp.check('V8 unknown position refused',
  pg_temp.ex($q$select public.phase9_submit_ballot('30000000-0000-0000-0000-00000000e001', pg_temp.k(9),
    '[{"position_id":"40000000-0000-0000-0000-0000000000ff","candidate_ids":["50000000-0000-0000-0000-00000000c001"]}]')$q$) like '%invalid_position%');
select pg_temp.check('V9 duplicate position entries refused',
  pg_temp.ex($q$select public.phase9_submit_ballot('30000000-0000-0000-0000-00000000e001', pg_temp.k(10),
    '[{"position_id":"40000000-0000-0000-0000-000000000001","candidate_ids":["50000000-0000-0000-0000-00000000c001"]},
      {"position_id":"40000000-0000-0000-0000-000000000001","candidate_ids":["50000000-0000-0000-0000-00000000c002"]}]')$q$) like '%duplicate_position%');
select pg_temp.check('V10 malformed selections refused',
  pg_temp.ex($q$select public.phase9_submit_ballot('30000000-0000-0000-0000-00000000e001', pg_temp.k(11),'{"not":"an array"}')$q$) like '%invalid_selections%');
select pg_temp.check('V11 ballot for a scheduled (not open) election refused',
  pg_temp.ex($q$select public.phase9_submit_ballot('30000000-0000-0000-0000-00000000e002', pg_temp.k(12),
    '[{"position_id":"40000000-0000-0000-0000-000000000021","candidate_ids":["50000000-0000-0000-0000-00000000c008"]}]')$q$) like '%voting_closed%');
select pg_temp.check('V12 all refused ballots left no ballot rows (only the two valid ones exist)',
  (select count(*) from public.ballots where election_id='30000000-0000-0000-0000-00000000e001') = 2);
select pg_temp.check('V13 only the two valid tokens are spent',
  (select count(*) from public.spent_ballot_tokens) = 2
  and exists(select 1 from public.spent_ballot_tokens where token_key = pg_temp.k(1))
  and exists(select 1 from public.spent_ballot_tokens where token_key = pg_temp.k(4)));

-- election closing: a paused election refuses ballots even with a valid token
-- status changes go through the guard; test fixture bypasses it on purpose (rolled back)
set local session_replication_role = replica;
update public.elections set status = 'paused' where id = '30000000-0000-0000-0000-00000000e001';
select pg_temp.check('V14 paused election refuses submission',
  pg_temp.ex($q$select public.phase9_submit_ballot('30000000-0000-0000-0000-00000000e001', pg_temp.k(13),
    '[{"position_id":"40000000-0000-0000-0000-000000000001","candidate_ids":["50000000-0000-0000-0000-00000000c001"]}]')$q$) like '%voting_closed%');
update public.elections set status = 'ongoing' where id = '30000000-0000-0000-0000-00000000e001';
set local session_replication_role = origin;

-- ---------- privileges ----------
select pg_temp.check('G1 anon cannot execute submit or claim',
  not has_function_privilege('anon','public.phase9_submit_ballot(uuid,bytea,jsonb)','EXECUTE')
  and not has_function_privilege('anon','public.phase9_claim_ballot_token(uuid,uuid)','EXECUTE'));
select pg_temp.check('G2 authenticated cannot execute submit or claim',
  not has_function_privilege('authenticated','public.phase9_submit_ballot(uuid,bytea,jsonb)','EXECUTE')
  and not has_function_privilege('authenticated','public.phase9_claim_ballot_token(uuid,uuid)','EXECUTE'));
select pg_temp.check('G3 PUBLIC has no execute grant on the new functions',
  not exists (select 1 from pg_proc p, aclexplode(p.proacl) a
               where p.proname like 'phase9%' and a.grantee = 0 and a.privilege_type = 'EXECUTE'));
select pg_temp.check('G4 service_role can execute submit and claim',
  has_function_privilege('service_role','public.phase9_submit_ballot(uuid,bytea,jsonb)','EXECUTE')
  and has_function_privilege('service_role','public.phase9_claim_ballot_token(uuid,uuid)','EXECUTE'));
select pg_temp.check('G5 spent token table is not readable or writable by clients',
  not has_table_privilege('anon','public.spent_ballot_tokens','SELECT')
  and not has_table_privilege('authenticated','public.spent_ballot_tokens','SELECT')
  and not has_table_privilege('authenticated','public.spent_ballot_tokens','INSERT')
  and not has_table_privilege('anon','public.ballots','SELECT')
  and not has_table_privilege('anon','public.ballot_selections','SELECT'));
select pg_temp.check('G6 spent token table has RLS enabled',
  (select relrowsecurity from pg_class where oid = 'public.spent_ballot_tokens'::regclass));

-- ---------- privacy: no identity, session, network or time columns on ballot tables ----------
select pg_temp.check('P1 ballot tables carry no student, user, session, IP, request or timestamp columns',
  not exists (
    select 1 from information_schema.columns
     where table_schema='public' and table_name in ('ballots','ballot_selections','spent_ballot_tokens')
       and (column_name ~* '(^|_)(student|user|auth|session|ip|request|created|updated|timestamp|time|date)(_|$)' or column_name ~* '_at$' or column_name ~* 'eligib')
  ));
select pg_temp.check('P2 ballots reference only their election (no FK to students or eligibility)',
  not exists (
    select 1 from information_schema.table_constraints tc
      join information_schema.constraint_column_usage ccu on ccu.constraint_name = tc.constraint_name
     where tc.table_name in ('ballots','ballot_selections','spent_ballot_tokens')
       and tc.constraint_type = 'FOREIGN KEY'
       and ccu.table_name in ('students','election_eligibility','student_identities','student_verification_sessions','voting_authorizations')
  ));
select pg_temp.check('P3 eligibility issuance flag cannot be joined to a ballot (no ballot column references eligibility)',
  not exists (select 1 from information_schema.columns c where c.table_name in ('ballots','ballot_selections','spent_ballot_tokens') and c.column_name like '%eligib%'));

-- ---------- report ----------
select (case when ok then 'PASS' else 'FAIL' end) as result, name from t_result order by name;
select count(*) filter (where ok) as passed, count(*) filter (where not ok) as failed from t_result;
do $$ begin if exists (select 1 from t_result where not ok) then raise exception 'Phase 9 SQL tests FAILED'; end if; end $$;
rollback;
