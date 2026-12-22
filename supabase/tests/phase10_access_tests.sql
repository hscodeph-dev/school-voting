-- Phase 10 staff-access tests. DISPOSABLE DATABASE ONLY. Fictional data. Ends with ROLLBACK.
-- The results API allows a caller only if (a) the election belongs to the caller's school and
-- (b) public.can_manage_election(caller, election, 'stats') is true. This file tests (b) for every kind of caller.
\set ON_ERROR_STOP on
begin;
set local session_replication_role = replica;
insert into auth.users(id,email) values
 ('00000000-0000-0000-0000-0000000c0001','adminA@x.test'),('00000000-0000-0000-0000-0000000c0002','adminB@x.test'),
 ('00000000-0000-0000-0000-0000000d0001','orgAssigned@x.test'),('00000000-0000-0000-0000-0000000d0002','orgUnassigned@x.test'),
 ('00000000-0000-0000-0000-0000000d0003','orgInactiveAssignment@x.test'),('00000000-0000-0000-0000-0000000d0004','orgDeactivated@x.test'),
 ('00000000-0000-0000-0000-0000000d0005','orgOtherElection@x.test');
insert into public.schools(id,name) values ('10000000-0000-0000-0000-0000000000f1','School F1'),('10000000-0000-0000-0000-0000000000f2','School F2');
insert into public.admin_users(id,school_id,username,full_name,active) values
 ('00000000-0000-0000-0000-0000000c0001','10000000-0000-0000-0000-0000000000f1','adminf1','Admin F1',true),
 ('00000000-0000-0000-0000-0000000c0002','10000000-0000-0000-0000-0000000000f2','adminf2','Admin F2',true);
insert into public.organizer_users(id,school_id,username,full_name,active) values
 ('00000000-0000-0000-0000-0000000d0001','10000000-0000-0000-0000-0000000000f1','o1','O1',true),
 ('00000000-0000-0000-0000-0000000d0002','10000000-0000-0000-0000-0000000000f1','o2','O2',true),
 ('00000000-0000-0000-0000-0000000d0003','10000000-0000-0000-0000-0000000000f1','o3','O3',true),
 ('00000000-0000-0000-0000-0000000d0004','10000000-0000-0000-0000-0000000000f1','o4','O4',false),
 ('00000000-0000-0000-0000-0000000d0005','10000000-0000-0000-0000-0000000000f1','o5','O5',true);
insert into public.elections(id,school_id,title,status) values
 ('31000000-0000-0000-0000-0000000000f1','10000000-0000-0000-0000-0000000000f1','E1','ongoing'),
 ('31000000-0000-0000-0000-0000000000f2','10000000-0000-0000-0000-0000000000f1','E2','ongoing');
insert into public.organizer_assignments(organizer_id,election_id,active) values
 ('00000000-0000-0000-0000-0000000d0001','31000000-0000-0000-0000-0000000000f1',true),
 ('00000000-0000-0000-0000-0000000d0003','31000000-0000-0000-0000-0000000000f1',false),
 ('00000000-0000-0000-0000-0000000d0004','31000000-0000-0000-0000-0000000000f1',true),
 ('00000000-0000-0000-0000-0000000d0005','31000000-0000-0000-0000-0000000000f2',true);
set local session_replication_role = origin;

create function pg_temp.chk(label text, who text, want boolean, election text default '31000000-0000-0000-0000-0000000000f1') returns void language plpgsql as $$
declare got boolean := public.can_manage_election(who::uuid, election::uuid, 'stats');
begin
  if got is distinct from want then raise exception 'FAIL %: got %, want %', label, got, want; end if;
  raise notice 'PASS %', label;
end $$;

select pg_temp.chk('admin of the same school may view results', '00000000-0000-0000-0000-0000000c0001', true);
select pg_temp.chk('admin of another school is refused',         '00000000-0000-0000-0000-0000000c0002', false);
select pg_temp.chk('assigned organizer may view results',        '00000000-0000-0000-0000-0000000d0001', true);
select pg_temp.chk('unassigned organizer is refused',            '00000000-0000-0000-0000-0000000d0002', false);
select pg_temp.chk('organizer with an inactive assignment is refused', '00000000-0000-0000-0000-0000000d0003', false);
select pg_temp.chk('deactivated organizer is refused',           '00000000-0000-0000-0000-0000000d0004', false);
select pg_temp.chk('organizer of ANOTHER election is refused',   '00000000-0000-0000-0000-0000000d0005', false);
select pg_temp.chk('same organizer IS allowed on their own election', '00000000-0000-0000-0000-0000000d0005', true, '31000000-0000-0000-0000-0000000000f2');
select pg_temp.chk('unknown user is refused',                    '00000000-0000-0000-0000-0000000eeeee', false);
do $$ begin
  if public.can_manage_election('00000000-0000-0000-0000-0000000d0001','31000000-0000-0000-0000-0000000000f1','lifecycle')
     or public.can_manage_election('00000000-0000-0000-0000-0000000d0001','31000000-0000-0000-0000-0000000000f1','eligibility') then
    raise exception 'FAIL organizer escalated to lifecycle/eligibility'; end if;
  raise notice 'PASS organizer cannot escalate to lifecycle or eligibility changes';
end $$;
do $$ begin
  -- the signed-in roles cannot call the Phase 10 functions directly, only the server (service_role) can
  if has_function_privilege('authenticated','public.phase10_read(uuid)','execute') or has_function_privilege('authenticated','public.phase10_turnout(uuid)','execute')
     or has_function_privilege('authenticated','public.phase10_publish(uuid,boolean)','execute') then raise exception 'FAIL authenticated can call phase10 functions'; end if;
  if not has_function_privilege('service_role','public.phase10_read(uuid)','execute') then raise exception 'FAIL service_role cannot call phase10_read'; end if;
  raise notice 'PASS only the server can call the results functions';
end $$;
rollback;
