-- Phase 9 Option B SQL tests. FOR A DISPOSABLE / LOCAL DATABASE ONLY (inserts fake data).
-- Usage: psql -q -v ON_ERROR_STOP=1 -d <disposable_db> -f phase9_option_b_local_tests.sql
-- Runs in one transaction and ends with ROLLBACK, so the database is left unchanged.
\set ON_ERROR_STOP on
\o /dev/null
begin;
create temp table t_result(name text, ok boolean, detail text);
grant insert, select on t_result to public;

-- Runs a statement; returns 'OK' or the error message.
create or replace function pg_temp.ex(q text) returns text language plpgsql as $$
begin execute q; return 'OK'; exception when others then return sqlerrm; end $$;
-- Records a check: expected and actual are compared as text.
create or replace function pg_temp.check(n text, expected text, actual text) returns void language plpgsql as $$
begin insert into t_result values (n, expected = actual, 'expected='||expected||' actual='||actual); end $$;

-- ---------- fixtures (fictional) ----------
insert into public.schools(id,name) values ('20000000-0000-0000-0000-00000000000a','Fictional School A');
insert into public.elections(id,school_id,title,category,status,starts_at,ends_at)
values ('21000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-00000000000a','Test Election','custom','draft',null,null);
insert into public.election_positions(id,election_id,title,sort_order,min_selections,max_selections,allow_abstain) values
 ('22000000-0000-0000-0000-000000000001','21000000-0000-0000-0000-000000000001','President',1,1,1,false),
 ('22000000-0000-0000-0000-000000000002','21000000-0000-0000-0000-000000000001','Council',2,0,2,true);
insert into public.candidates(id,election_id,candidate_number,full_name,approval_status) values
 ('23000000-0000-0000-0000-00000000000a','21000000-0000-0000-0000-000000000001',1,'Fictional Candidate A','approved'),
 ('23000000-0000-0000-0000-00000000000b','21000000-0000-0000-0000-000000000001',2,'Fictional Candidate B','approved'),
 ('23000000-0000-0000-0000-00000000000c','21000000-0000-0000-0000-000000000001',3,'Fictional Candidate C','approved'),
 ('23000000-0000-0000-0000-00000000000d','21000000-0000-0000-0000-000000000001',4,'Fictional Candidate D','approved'),
 ('23000000-0000-0000-0000-00000000000e','21000000-0000-0000-0000-000000000001',5,'Fictional Candidate E (pending)','pending');
insert into public.candidate_positions(election_id,candidate_id,position_id) values
 ('21000000-0000-0000-0000-000000000001','23000000-0000-0000-0000-00000000000a','22000000-0000-0000-0000-000000000001'),
 ('21000000-0000-0000-0000-000000000001','23000000-0000-0000-0000-00000000000b','22000000-0000-0000-0000-000000000001'),
 ('21000000-0000-0000-0000-000000000001','23000000-0000-0000-0000-00000000000c','22000000-0000-0000-0000-000000000002'),
 ('21000000-0000-0000-0000-000000000001','23000000-0000-0000-0000-00000000000d','22000000-0000-0000-0000-000000000002'),
 ('21000000-0000-0000-0000-000000000001','23000000-0000-0000-0000-00000000000e','22000000-0000-0000-0000-000000000001');
insert into public.students(id,school_id,student_id,full_name,grade,section,school_email,enrollment_status) values
 ('24000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-00000000000a','FIC-001','Fictional Student 1','10','Alpha','s1@x.test','active'),
 ('24000000-0000-0000-0000-000000000002','20000000-0000-0000-0000-00000000000a','FIC-002','Fictional Student 2','10','Alpha','s2@x.test','active'),
 ('24000000-0000-0000-0000-000000000003','20000000-0000-0000-0000-00000000000a','FIC-003','Fictional Student 3','10','Beta','s3@x.test','active');
-- Phase 8 locks structure once ongoing, so the election opens only after fixtures are complete.
select set_config('app.status_change','1',true);
update public.elections set status='scheduled' where id='21000000-0000-0000-0000-000000000001';
update public.elections set status='ongoing' where id='21000000-0000-0000-0000-000000000001';
insert into public.election_eligibility(election_id,school_id,student_id,eligible,consumed) values
 ('21000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-00000000000a','24000000-0000-0000-0000-000000000001',true,false),
 ('21000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-00000000000a','24000000-0000-0000-0000-000000000002',true,false),
 ('21000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-00000000000a','24000000-0000-0000-0000-000000000003',false,false);

-- Token hashes are 64 hex characters (SHA-256 of a random token in the real app), computed in SQL.
select encode(digest('tok1','sha256'),'hex') as h1, encode(digest('tok2','sha256'),'hex') as h2,
       encode(digest('tok3','sha256'),'hex') as h3, encode(digest('tok4','sha256'),'hex') as h4 \gset

\set E 21000000-0000-0000-0000-000000000001
\set S1 24000000-0000-0000-0000-000000000001
\set S2 24000000-0000-0000-0000-000000000002
\set S3 24000000-0000-0000-0000-000000000003

-- ---------- issuance ----------
select pg_temp.check('issue: eligible student gets a token', 'OK',
  pg_temp.ex(format('select public.issue_voting_token(%L,%L,%L)', :'E', :'S1', :'h1')));
select pg_temp.check('issue: token row stored', '1',
  (select count(*) from public.voting_tokens where token_hash = :'h1')::text);
select pg_temp.check('issue: eligibility marked consumed', 'true',
  (select consumed::text from public.election_eligibility where student_id = :'S1'));
select pg_temp.check('issue: second token for same student refused', 'not_eligible',
  substring(pg_temp.ex(format('select public.issue_voting_token(%L,%L,%L)', :'E', :'S1', :'h2')) from 'not_eligible'));
select pg_temp.check('issue: non-eligible student refused', 'not_eligible',
  substring(pg_temp.ex(format('select public.issue_voting_token(%L,%L,%L)', :'E', :'S3', :'h2')) from 'not_eligible'));
select pg_temp.check('issue: token row count unchanged after refusals', '1',
  (select count(*) from public.voting_tokens)::text);

-- ---------- submission: valid ballot ----------
select pg_temp.check('submit: valid ballot accepted', 'OK',
  pg_temp.ex(format($q$select public.submit_ballot(%L, '[{"position_id":"%s","candidate_id":"%s"},{"position_id":"%s","candidate_id":"%s"}]'::jsonb)$q$,
    :'h1', '22000000-0000-0000-0000-000000000001', '23000000-0000-0000-0000-00000000000a',
    '22000000-0000-0000-0000-000000000002', '23000000-0000-0000-0000-00000000000c')));
select pg_temp.check('submit: one ballot stored', '1', (select count(*) from public.ballots)::text);
select pg_temp.check('submit: two selections stored', '2', (select count(*) from public.ballot_selections)::text);
select pg_temp.check('submit: token removed after use', '0', (select count(*) from public.voting_tokens where token_hash = :'h1')::text);

-- ---------- replay and invalid tokens ----------
select pg_temp.check('submit: replayed token rejected', 'invalid_token',
  substring(pg_temp.ex(format($q$select public.submit_ballot(%L, '[{"position_id":"%s","candidate_id":"%s"}]'::jsonb)$q$, :'h1', '22000000-0000-0000-0000-000000000001', '23000000-0000-0000-0000-00000000000a')) from 'invalid_token'));
select pg_temp.check('submit: unknown token rejected', 'invalid_token',
  substring(pg_temp.ex(format($q$select public.submit_ballot(%L, '[]'::jsonb)$q$, :'h4')) from 'invalid_token'));
select pg_temp.check('submit: still exactly one ballot after replay attempts', '1', (select count(*) from public.ballots)::text);

-- ---------- submission rules (use a fresh token for each) ----------
select pg_temp.check('issue: second student token', 'OK',
  pg_temp.ex(format('select public.issue_voting_token(%L,%L,%L)', :'E', :'S2', :'h2')));
select pg_temp.check('rule: over max selections rejected', 'invalid_selection_count',
  substring(pg_temp.ex(format($q$select public.submit_ballot(%L, '[{"position_id":"%s","candidate_id":"%s"},{"position_id":"%s","candidate_id":"%s"}]'::jsonb)$q$,
    :'h2', '22000000-0000-0000-0000-000000000001', '23000000-0000-0000-0000-00000000000a', '22000000-0000-0000-0000-000000000001', '23000000-0000-0000-0000-00000000000b')) from 'invalid_selection_count|duplicate_selection'));
select pg_temp.check('rule: unapproved candidate rejected', 'invalid_selection',
  substring(pg_temp.ex(format($q$select public.submit_ballot(%L, '[{"position_id":"%s","candidate_id":"%s"}]'::jsonb)$q$,
    :'h2', '22000000-0000-0000-0000-000000000001', '23000000-0000-0000-0000-00000000000e')) from 'invalid_selection'));
select pg_temp.check('rule: candidate on wrong position rejected', 'invalid_selection',
  substring(pg_temp.ex(format($q$select public.submit_ballot(%L, '[{"position_id":"%s","candidate_id":"%s"}]'::jsonb)$q$,
    :'h2', '22000000-0000-0000-0000-000000000001', '23000000-0000-0000-0000-00000000000c')) from 'invalid_selection'));
select pg_temp.check('rule: required position with no selection rejected', 'invalid_selection_count',
  substring(pg_temp.ex(format($q$select public.submit_ballot(%L, '[]'::jsonb)$q$, :'h2')) from 'invalid_selection_count'));
select pg_temp.check('rule: non-object selections rejected', 'invalid_selections',
  substring(pg_temp.ex(format($q$select public.submit_ballot(%L, '{}'::jsonb)$q$, :'h2')) from 'invalid_selections'));
select pg_temp.check('rule: token still usable after rejected ballots', '1',
  (select count(*) from public.voting_tokens where token_hash = :'h2')::text);

-- ---------- closed election ----------
select set_config('app.status_change','1',true);
update public.elections set status = 'paused' where id = :'E';
select pg_temp.check('closed: submit refused while paused', 'voting_closed',
  substring(pg_temp.ex(format($q$select public.submit_ballot(%L, '[{"position_id":"%s","candidate_id":"%s"}]'::jsonb)$q$,
    :'h2', '22000000-0000-0000-0000-000000000001', '23000000-0000-0000-0000-00000000000a')) from 'voting_closed'));
select pg_temp.check('closed: issuance refused while paused', 'voting_closed',
  substring(pg_temp.ex(format('select public.issue_voting_token(%L,%L,%L)', :'E', :'S3', :'h3')) from 'voting_closed'));
update public.elections set status = 'ongoing' where id = :'E';
select set_config('app.status_change','0',true);
select pg_temp.check('closed: token still present after refused submit', '1',
  (select count(*) from public.voting_tokens where token_hash = :'h2')::text);
select pg_temp.check('submit: second valid ballot accepted', 'OK',
  pg_temp.ex(format($q$select public.submit_ballot(%L, '[{"position_id":"%s","candidate_id":"%s"}]'::jsonb)$q$,
    :'h2', '22000000-0000-0000-0000-000000000001', '23000000-0000-0000-0000-00000000000b')));

-- ---------- privacy: no linking columns ----------
select pg_temp.check('privacy: ballots has no student or token column', '0',
  (select count(*) from information_schema.columns where table_schema='public' and table_name='ballots'
     and column_name ~ 'student|token|eligib|auth')::text);
select pg_temp.check('privacy: ballot_selections has no student or token column', '0',
  (select count(*) from information_schema.columns where table_schema='public' and table_name='ballot_selections'
     and column_name ~ 'student|token|eligib|auth')::text);
select pg_temp.check('privacy: voting_tokens has no student column', '0',
  (select count(*) from information_schema.columns where table_schema='public' and table_name='voting_tokens'
     and column_name ~ 'student|eligib|created|issued|consumed')::text);
select pg_temp.check('privacy: no timestamp columns on ballots', '0',
  (select count(*) from information_schema.columns where table_schema='public' and table_name in ('ballots','ballot_selections') and data_type like 'timestamp%')::text);

-- ---------- access control ----------
set local role anon;
select pg_temp.check('rls: anon cannot read voting_tokens', 'denied',
  case when pg_temp.ex('select 1 from public.voting_tokens') like '%permission denied%' then 'denied' else 'allowed' end);
select pg_temp.check('rls: anon cannot read ballots', 'denied',
  case when pg_temp.ex('select 1 from public.ballots') like '%permission denied%' then 'denied' else 'allowed' end);
select pg_temp.check('rls: anon cannot execute submit_ballot', 'denied',
  case when pg_temp.ex(format($q$select public.submit_ballot(%L,'[]'::jsonb)$q$, :'h2')) like '%permission denied%' then 'denied' else 'allowed' end);
select pg_temp.check('rls: anon cannot execute issue_voting_token', 'denied',
  case when pg_temp.ex(format('select public.issue_voting_token(%L,%L,%L)', :'E', :'S3', :'h3')) like '%permission denied%' then 'denied' else 'allowed' end);
reset role;

-- ---------- results ----------
\o
select name, case when ok then 'PASS' else 'FAIL' end as result, detail from t_result order by name;
select count(*) filter (where ok) as passed, count(*) filter (where not ok) as failed from t_result;
rollback;
