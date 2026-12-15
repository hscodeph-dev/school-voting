-- Phase 8 SQL tests. FOR A DISPOSABLE / LOCAL DATABASE ONLY (inserts fake auth users). Ends with ROLLBACK.
-- Usage: psql -q -v ON_ERROR_STOP=1 -d <disposable_db> -f phase8_local_sql_tests.sql
\set ON_ERROR_STOP on
\o /dev/null
begin;
create temp table t_result(name text, ok boolean);
grant insert, select on t_result to public;
create or replace function pg_temp.check(n text, c boolean) returns void language plpgsql as $$
begin insert into t_result values (n, coalesce(c,false)); end $$;
-- runs a statement and returns 'OK' or the error message
create or replace function pg_temp.ex(q text) returns text language plpgsql as $$
begin execute q; return 'OK'; exception when others then return sqlerrm; end $$;
create or replace function pg_temp.val(q text) returns text language plpgsql as $$
declare r text; begin execute q into r; return r; exception when others then return 'ERR '||sqlerrm; end $$;

-- ---------- fixtures (fictional) ----------
insert into auth.users(id,email) values
 ('00000000-0000-0000-0000-0000000a0001','adminA@x.test'),('00000000-0000-0000-0000-0000000a0002','adminB@x.test'),
 ('00000000-0000-0000-0000-0000000b0001','orgFull@x.test'),('00000000-0000-0000-0000-0000000b0002','orgNone@x.test'),
 ('00000000-0000-0000-0000-0000000b0003','orgOther@x.test'),('00000000-0000-0000-0000-0000000b0004','orgEdit@x.test');
insert into public.schools(id,name) values ('10000000-0000-0000-0000-00000000000a','School A'),('10000000-0000-0000-0000-00000000000b','School B');
insert into public.admin_users(id,school_id,username,full_name,active) values
 ('00000000-0000-0000-0000-0000000a0001','10000000-0000-0000-0000-00000000000a','admina','Admin A',true),
 ('00000000-0000-0000-0000-0000000a0002','10000000-0000-0000-0000-00000000000b','adminb','Admin B',true);
insert into public.organizer_users(id,school_id,username,full_name,active) values
 ('00000000-0000-0000-0000-0000000b0001','10000000-0000-0000-0000-00000000000a','orgfull','Org Full',true),
 ('00000000-0000-0000-0000-0000000b0002','10000000-0000-0000-0000-00000000000a','orgnone','Org None',true),
 ('00000000-0000-0000-0000-0000000b0003','10000000-0000-0000-0000-00000000000a','orgother','Org Other',true),
 ('00000000-0000-0000-0000-0000000b0004','10000000-0000-0000-0000-00000000000a','orgedit','Org Edit',true);
insert into public.students(school_id,student_id,full_name,grade,section,department,school_email,enrollment_status)
select '10000000-0000-0000-0000-00000000000a','A-'||n,'Student A'||n,
       case when n<=4 then '10' when n<=8 then '11' else '12' end,
       case when n%2=0 then 'Alpha' else 'Beta' end,
       case when n<=3 then 'Robotics Club' else 'General' end,
       'a'||n||'@x.test', case when n=9 then 'inactive' else 'active' end
  from generate_series(1,10) n;
insert into public.students(school_id,student_id,full_name,grade,section,school_email,enrollment_status)
values ('10000000-0000-0000-0000-00000000000b','B-1','Student B1','10','Alpha','b1@x.test','active');

\set A '\'00000000-0000-0000-0000-0000000a0001\''
\set B '\'00000000-0000-0000-0000-0000000a0002\''
\set SA '\'10000000-0000-0000-0000-00000000000a\''
\set ORGF '\'00000000-0000-0000-0000-0000000b0001\''
\set ORGN '\'00000000-0000-0000-0000-0000000b0002\''
\set ORGO '\'00000000-0000-0000-0000-0000000b0003\''
\set ORGE '\'00000000-0000-0000-0000-0000000b0004\''

-- ---------- E: create / update ----------
select set_config('t.e1', (public.create_election(:A::uuid, :SA::uuid,
  jsonb_build_object('title','Student Council 2027','category','student_council','starts_at',(now()+interval '1 day'),'ends_at',(now()+interval '3 days'))))::text, false);
select pg_temp.check('E1 admin creates a draft election', (select status='draft' from public.elections where id=current_setting('t.e1')::uuid));
select pg_temp.check('E2 creation is audited', exists(select 1 from public.audit_logs where action='election.created' and target_id=current_setting('t.e1')::uuid));
select pg_temp.check('E3 organizer cannot create elections', pg_temp.ex(format($q$select public.create_election(%L,%L,'{"title":"Nope","starts_at":"2030-01-01T00:00:00Z","ends_at":"2030-01-02T00:00:00Z"}')$q$,:ORGF,:SA)) = 'ERR:forbidden');
select pg_temp.check('E4 admin of another school cannot create here', pg_temp.ex(format($q$select public.create_election(%L,%L,'{"title":"Nope","starts_at":"2030-01-01T00:00:00Z","ends_at":"2030-01-02T00:00:00Z"}')$q$,:B,:SA)) = 'ERR:forbidden');
select pg_temp.check('E5 end before start rejected', pg_temp.ex(format($q$select public.create_election(%L,%L,'{"title":"Bad dates","starts_at":"2030-01-02T00:00:00Z","ends_at":"2030-01-01T00:00:00Z"}')$q$,:A,:SA)) = 'ERR:invalid_dates');
select pg_temp.check('E6 end date in the past rejected', pg_temp.ex(format($q$select public.create_election(%L,%L,'{"title":"Past one","starts_at":"2020-01-01T00:00:00Z","ends_at":"2020-01-02T00:00:00Z"}')$q$,:A,:SA)) = 'ERR:end_in_past');
select pg_temp.check('E7 short title / bad category / bad date text rejected',
  pg_temp.ex(format($q$select public.create_election(%L,%L,'{"title":"ab","starts_at":"2030-01-01T00:00:00Z","ends_at":"2030-01-02T00:00:00Z"}')$q$,:A,:SA)) = 'ERR:invalid_title'
  and pg_temp.ex(format($q$select public.create_election(%L,%L,'{"title":"Okay title","category":"weird","starts_at":"2030-01-01T00:00:00Z","ends_at":"2030-01-02T00:00:00Z"}')$q$,:A,:SA)) = 'ERR:invalid_category'
  and pg_temp.ex(format($q$select public.create_election(%L,%L,'{"title":"Okay title","starts_at":"not a date","ends_at":"2030-01-02T00:00:00Z"}')$q$,:A,:SA)) = 'ERR:invalid_starts_at');
select pg_temp.check('E8 admin edits draft', pg_temp.ex(format($q$select public.update_election(%L,%L,'{"description":"A complete description for the election.","results_visibility":"final_only"}')$q$,:A,current_setting('t.e1'))) = 'OK');
select pg_temp.check('E9 organizer WITHOUT edit permission cannot edit', pg_temp.ex(format($q$select public.update_election(%L,%L,'{"title":"Hacked"}')$q$,:ORGF,current_setting('t.e1'))) = 'ERR:forbidden');
select pg_temp.check('E10 unknown field is refused', pg_temp.ex(format($q$select public.update_election(%L,%L,'{"status":"ongoing"}')$q$,:A,current_setting('t.e1'))) like 'ERR:field_locked%');
select pg_temp.check('E11 direct SQL status change is blocked by the database guard',
  pg_temp.ex(format($q$update public.elections set status='ongoing' where id=%L$q$,current_setting('t.e1'))) = 'ERR:status_change_requires_workflow');
select pg_temp.check('E12 invalid voting_rules (non-boolean) rejected', pg_temp.ex(format($q$select public.update_election(%L,%L,'{"voting_rules":{"x":"yes"}}')$q$,:A,current_setting('t.e1'))) = 'ERR:invalid_voting_rules');

-- organizer assignments + permission
insert into public.organizer_assignments(organizer_id,election_id,can_manage_candidates,can_manage_students)
values (:ORGF::uuid,current_setting('t.e1')::uuid,true,true),(:ORGN::uuid,current_setting('t.e1')::uuid,false,false),(:ORGE::uuid,current_setting('t.e1')::uuid,false,false);
select pg_temp.check('E13 organizer with edit permission disabled still cannot edit', pg_temp.ex(format($q$select public.update_election(%L,%L,'{"school_year":"2027"}')$q$,:ORGE,current_setting('t.e1'))) = 'ERR:forbidden');
insert into public.role_permissions(school_id,role_name,permission_key,enabled) values (:SA::uuid,'organizer','elections.edit',true);
select pg_temp.check('E14 once the school enables elections.edit, an ASSIGNED organizer can edit', pg_temp.ex(format($q$select public.update_election(%L,%L,'{"school_year":"2027"}')$q$,:ORGE,current_setting('t.e1'))) = 'OK');
select pg_temp.check('E15 an UNASSIGNED organizer still cannot, even with the permission on', pg_temp.ex(format($q$select public.update_election(%L,%L,'{"school_year":"x"}')$q$,:ORGO,current_setting('t.e1'))) = 'ERR:forbidden');
select pg_temp.check('E16 organizers can never change lifecycle', pg_temp.ex(format($q$select public.change_election_status(%L,%L,'cancelled','because reasons')$q$,:ORGF,current_setting('t.e1'))) = 'ERR:forbidden');

-- ---------- P: positions ----------
select set_config('t.p1', (public.save_position(:A::uuid,current_setting('t.e1')::uuid,null,'{"title":"President","sort_order":10,"min_selections":1,"max_selections":1}'))::text, false);
select set_config('t.p2', (public.save_position(:A::uuid,current_setting('t.e1')::uuid,null,'{"title":"Secretary","sort_order":20,"min_selections":0,"max_selections":2,"allow_abstain":true}'))::text, false);
select set_config('t.p3', (public.save_position(:A::uuid,current_setting('t.e1')::uuid,null,'{"title":"Treasurer","sort_order":30}'))::text, false);
select pg_temp.check('P1 positions created', (select count(*)=3 from public.election_positions where election_id=current_setting('t.e1')::uuid));
select pg_temp.check('P2 duplicate position title rejected', pg_temp.ex(format($q$select public.save_position(%L,%L,null,'{"title":"President"}')$q$,:A,current_setting('t.e1'))) = 'ERR:duplicate_position');
select pg_temp.check('P3 invalid selection limits rejected', pg_temp.ex(format($q$select public.save_position(%L,%L,null,'{"title":"Auditor","min_selections":3,"max_selections":2}')$q$,:A,current_setting('t.e1'))) = 'ERR:invalid_selection_limits'
   and pg_temp.ex(format($q$select public.save_position(%L,%L,null,'{"title":"Auditor","max_selections":0}')$q$,:A,current_setting('t.e1'))) = 'ERR:invalid_max_selections');
select set_config('t.m', pg_temp.ex(format($q$select public.save_position(%L,%L,%L,'{"max_selections":3}')$q$,:A,current_setting('t.e1'),current_setting('t.p2'))), false);
select pg_temp.check('P4 position edited', current_setting('t.m')='OK' and (select max_selections from public.election_positions where id=current_setting('t.p2')::uuid)=3);
select pg_temp.check('P5 an UNASSIGNED organizer cannot add positions', pg_temp.ex(format($q$select public.save_position(%L,%L,null,'{"title":"Sneaky"}')$q$,:ORGO,current_setting('t.e1'))) = 'ERR:forbidden');
select public.reorder_positions(:A::uuid,current_setting('t.e1')::uuid,array[current_setting('t.p3')::uuid,current_setting('t.p1')::uuid,current_setting('t.p2')::uuid]);
select pg_temp.check('P6 reorder is atomic and applied', (select array_agg(title order by sort_order) from public.election_positions where election_id=current_setting('t.e1')::uuid) = array['Treasurer','President','Secretary']);
select pg_temp.check('P7 reorder with a missing/foreign id is refused', pg_temp.ex(format($q$select public.reorder_positions(%L,%L,array[%L::uuid,%L::uuid])$q$,:A,current_setting('t.e1'),current_setting('t.p1'),current_setting('t.p2'))) = 'ERR:invalid_order');
select set_config('t.m', pg_temp.ex(format($q$select public.delete_position(%L,%L)$q$,:A,current_setting('t.p3'))), false);
select pg_temp.check('P8 unused position can be deleted', current_setting('t.m')='OK' and not exists(select 1 from public.election_positions where id=current_setting('t.p3')::uuid));

-- a second election in the same school and one in school B (for cross-checks)
select set_config('t.e2', (public.create_election(:A::uuid,:SA::uuid,'{"title":"Other Election","starts_at":"2031-01-01T00:00:00Z","ends_at":"2031-01-05T00:00:00Z"}'))::text, false);
select set_config('t.pX', (public.save_position(:A::uuid,current_setting('t.e2')::uuid,null,'{"title":"President"}'))::text, false);
select set_config('t.eB', (public.create_election(:B::uuid,'10000000-0000-0000-0000-00000000000b','{"title":"School B Election","starts_at":"2031-01-01T00:00:00Z","ends_at":"2031-01-05T00:00:00Z"}'))::text, false);

-- ---------- C: candidates ----------
select set_config('t.c1', (public.register_candidate(:A::uuid,current_setting('t.e1')::uuid,
   '{"candidate_number":1,"full_name":"Candidate One","party":"Unity","slogan":"Together","achievements":["Honor roll","Debate captain"]}',
   array[current_setting('t.p1')::uuid]))::text, false);
select pg_temp.check('C1 candidate + position link created together, status pending',
  (select approval_status='pending' and achievements=array['Honor roll','Debate captain'] from public.candidates where id=current_setting('t.c1')::uuid)
  and (select count(*)=1 from public.candidate_positions where candidate_id=current_setting('t.c1')::uuid));
select pg_temp.check('C2 candidate creation is audited', exists(select 1 from public.audit_logs where action='candidate.created' and target_id=current_setting('t.c1')::uuid));
select pg_temp.check('C3 duplicate candidate number rejected and leaves NO partial rows',
  pg_temp.ex(format($q$select public.register_candidate(%L,%L,'{"candidate_number":1,"full_name":"Dup Candidate"}',array[%L::uuid])$q$,:A,current_setting('t.e1'),current_setting('t.p1'))) = 'ERR:duplicate_candidate_number'
  and (select count(*) from public.candidates where election_id=current_setting('t.e1')::uuid)=1);
select pg_temp.check('C4 position from ANOTHER election rejected, nothing inserted (atomic)',
  pg_temp.ex(format($q$select public.register_candidate(%L,%L,'{"candidate_number":2,"full_name":"Wrong Pos"}',array[%L::uuid])$q$,:A,current_setting('t.e1'),current_setting('t.pX'))) = 'ERR:position_not_in_election'
  and (select count(*) from public.candidates where election_id=current_setting('t.e1')::uuid)=1
  and (select count(*) from public.candidate_positions where election_id=current_setting('t.e1')::uuid)=1);
select pg_temp.check('C5 invalid input rejected (short name, zero number, empty/duplicate positions, too many achievements)',
  pg_temp.ex(format($q$select public.register_candidate(%L,%L,'{"candidate_number":2,"full_name":"X"}',array[%L::uuid])$q$,:A,current_setting('t.e1'),current_setting('t.p1'))) = 'ERR:invalid_full_name'
  and pg_temp.ex(format($q$select public.register_candidate(%L,%L,'{"candidate_number":0,"full_name":"Valid Name"}',array[%L::uuid])$q$,:A,current_setting('t.e1'),current_setting('t.p1'))) = 'ERR:invalid_candidate_number'
  and pg_temp.ex(format($q$select public.register_candidate(%L,%L,'{"candidate_number":2,"full_name":"Valid Name"}',array[]::uuid[])$q$,:A,current_setting('t.e1'))) = 'ERR:invalid_positions'
  and pg_temp.ex(format($q$select public.register_candidate(%L,%L,'{"candidate_number":2,"full_name":"Valid Name"}',array[%L::uuid,%L::uuid])$q$,:A,current_setting('t.e1'),current_setting('t.p1'),current_setting('t.p1'))) = 'ERR:duplicate_positions'
  and pg_temp.ex(format($q$select public.register_candidate(%L,%L,%L,array[%L::uuid])$q$,:A,current_setting('t.e1'),
        (select jsonb_build_object('candidate_number',2,'full_name','Valid Name','achievements',(select jsonb_agg('a'||i) from generate_series(1,21) i))::text),current_setting('t.p1'))) = 'ERR:invalid_achievements');
select pg_temp.check('C6 organizer WITHOUT candidate permission refused', pg_temp.ex(format($q$select public.register_candidate(%L,%L,'{"candidate_number":9,"full_name":"Nope Nope"}',array[%L::uuid])$q$,:ORGN,current_setting('t.e1'),current_setting('t.p1'))) = 'ERR:forbidden');
select pg_temp.check('C7 organizer WITH candidate permission can register', pg_temp.ex(format($q$select public.register_candidate(%L,%L,'{"candidate_number":3,"full_name":"Org Added"}',array[%L::uuid])$q$,:ORGF,current_setting('t.e1'),current_setting('t.p1'))) = 'OK');
select pg_temp.check('C8 organizer of ANOTHER election refused', pg_temp.ex(format($q$select public.register_candidate(%L,%L,'{"candidate_number":4,"full_name":"Cross Elec"}',array[%L::uuid])$q$,:ORGF,current_setting('t.e2'),current_setting('t.pX'))) = 'ERR:forbidden');
select pg_temp.check('C9 admin of another school refused', pg_temp.ex(format($q$select public.register_candidate(%L,%L,'{"candidate_number":4,"full_name":"Cross School"}',array[%L::uuid])$q$,:B,current_setting('t.e1'),current_setting('t.p1'))) = 'ERR:forbidden');
select pg_temp.check('C10 delete of an in-use position refused', pg_temp.ex(format($q$select public.delete_position(%L,%L)$q$,:A,current_setting('t.p1'))) = 'ERR:position_in_use');
select set_config('t.m', pg_temp.ex(format($q$select public.update_candidate(%L,%L,'{"slogan":"New slogan","grade":"11"}',array[%L::uuid,%L::uuid])$q$,:A,current_setting('t.c1'),current_setting('t.p1'),current_setting('t.p2'))), false);
select pg_temp.check('C11 update candidate replaces positions atomically', current_setting('t.m')='OK'
  and (select count(*)=2 from public.candidate_positions where candidate_id=current_setting('t.c1')::uuid)
  and (select slogan='New slogan' from public.candidates where id=current_setting('t.c1')::uuid));
select pg_temp.check('C12 failed update (bad position) leaves positions untouched',
  pg_temp.ex(format($q$select public.update_candidate(%L,%L,'{}',array[%L::uuid])$q$,:A,current_setting('t.c1'),current_setting('t.pX'))) = 'ERR:position_not_in_election'
  and (select count(*)=2 from public.candidate_positions where candidate_id=current_setting('t.c1')::uuid));
select pg_temp.check('C13 candidate photo path must match the candidate (and returns old path)',
  pg_temp.ex(format($q$select public.set_candidate_photo(%L,%L,'candidates/other/path.png')$q$,:A,current_setting('t.c1'))) = 'ERR:invalid_photo_path'
  and pg_temp.ex(format($q$select public.set_candidate_photo(%L,%L,%L)$q$,:A,current_setting('t.c1'),'candidates/'||current_setting('t.e1')||'/'||current_setting('t.c1')||'/'||gen_random_uuid()||'.png')) = 'OK');

-- status machine
select pg_temp.check('C14 approve requires a position and works from pending', pg_temp.ex(format($q$select public.set_candidate_status(%L,%L,'approved')$q$,:A,current_setting('t.c1'))) = 'OK');
select pg_temp.check('C15 disqualify requires a reason', pg_temp.ex(format($q$select public.set_candidate_status(%L,%L,'disqualified')$q$,:A,current_setting('t.c1'))) = 'ERR:reason_required'
   and pg_temp.ex(format($q$select public.set_candidate_status(%L,%L,'disqualified','Rule violation')$q$,:A,current_setting('t.c1'))) = 'OK');
select pg_temp.check('C16 invalid candidate status transitions refused', pg_temp.ex(format($q$select public.set_candidate_status(%L,%L,'approved')$q$,:A,current_setting('t.c1'))) = 'ERR:invalid_status_transition'
   and pg_temp.ex(format($q$select public.set_candidate_status(%L,%L,'bogus')$q$,:A,current_setting('t.c1'))) = 'ERR:invalid_status');
select pg_temp.check('C17 status changes are audited with from/to', exists(select 1 from public.audit_logs where action='candidate.status_changed' and target_id=current_setting('t.c1')::uuid and metadata->>'to'='disqualified'));
select public.set_candidate_status(:A::uuid,current_setting('t.c1')::uuid,'pending');
select public.set_candidate_status(:A::uuid,current_setting('t.c1')::uuid,'approved');

-- ---------- G: eligibility ----------
select pg_temp.check('G1 preview "all" counts active students only (9 of 10, school B excluded)', (public.preview_eligibility(:A::uuid,current_setting('t.e1')::uuid,'{"mode":"all"}')->>'matching')::int = 9);
select pg_temp.check('G2 preview grade 10 = 4', (public.preview_eligibility(:A::uuid,current_setting('t.e1')::uuid,'{"mode":"grade","grades":["10"]}')->>'matching')::int = 4);
select pg_temp.check('G3 preview section Alpha (case-insensitive)', (public.preview_eligibility(:A::uuid,current_setting('t.e1')::uuid,'{"mode":"section","sections":["alpha"]}')->>'matching')::int = 5);
select pg_temp.check('G4 preview class (grade 11 + Beta)', (public.preview_eligibility(:A::uuid,current_setting('t.e1')::uuid,'{"mode":"class","classes":[{"grade":"11","section":"Beta"}]}')->>'matching')::int = 2);
select pg_temp.check('G5 preview department (Robotics Club)', (public.preview_eligibility(:A::uuid,current_setting('t.e1')::uuid,'{"mode":"department","departments":["Robotics Club"]}')->>'matching')::int = 3);
select pg_temp.check('G6 invalid rules rejected', pg_temp.ex(format($q$select public.preview_eligibility(%L,%L,'{"mode":"galaxy"}')$q$,:A,current_setting('t.e1'))) = 'ERR:invalid_rule'
   and pg_temp.ex(format($q$select public.preview_eligibility(%L,%L,'{"mode":"grade","grades":[]}')$q$,:A,current_setting('t.e1'))) = 'ERR:invalid_rule');
select public.apply_eligibility_rule(:A::uuid,current_setting('t.e1')::uuid,'{"mode":"all"}');
select pg_temp.check('G7 apply "all": 9 eligible rows, none for school B, rule stored', (select count(*)=9 from public.election_eligibility where election_id=current_setting('t.e1')::uuid and eligible)
   and not exists(select 1 from public.election_eligibility g join public.students s on s.id=g.student_id where g.election_id=current_setting('t.e1')::uuid and s.school_id<>:SA::uuid)
   and (select eligibility_rule->>'mode'='all' from public.elections where id=current_setting('t.e1')::uuid));
select pg_temp.check('G8 applying twice creates no duplicates', (public.apply_eligibility_rule(:A::uuid,current_setting('t.e1')::uuid,'{"mode":"all"}')->>'added')::int = 0
   and (select count(*)=9 from public.election_eligibility where election_id=current_setting('t.e1')::uuid));
update public.election_eligibility set consumed=true where election_id=current_setting('t.e1')::uuid and student_id=(select id from public.students where student_id='A-5');
select public.apply_eligibility_rule(:A::uuid,current_setting('t.e1')::uuid,'{"mode":"grade","grades":["10"]}');
select pg_temp.check('G9 narrowing to grade 10 disables others but PROTECTS already-consumed eligibility',
  (select count(*) from public.election_eligibility where election_id=current_setting('t.e1')::uuid and eligible)=5
  and (select eligible and consumed from public.election_eligibility where election_id=current_setting('t.e1')::uuid and student_id=(select id from public.students where student_id='A-5')));
select pg_temp.check('G10 organizer cannot preview or apply rules', pg_temp.ex(format($q$select public.apply_eligibility_rule(%L,%L,'{"mode":"all"}')$q$,:ORGF,current_setting('t.e1'))) = 'ERR:forbidden'
   and pg_temp.ex(format($q$select public.preview_eligibility(%L,%L,'{"mode":"all"}')$q$,:ORGF,current_setting('t.e1'))) = 'ERR:forbidden');
select pg_temp.check('G11 organizer WITH student permission can list eligible students, one WITHOUT cannot',
  (select count(*) from public.eligible_student_list(:ORGF::uuid,current_setting('t.e1')::uuid))=5
  and pg_temp.ex(format($q$select * from public.eligible_student_list(%L,%L)$q$,:ORGN,current_setting('t.e1'))) = 'ERR:forbidden');
select pg_temp.check('G12 stats available to assigned organizers, refused to unassigned', (public.election_stats(:ORGN::uuid,current_setting('t.e1')::uuid)->>'eligible')::int = 5
   and pg_temp.ex(format($q$select public.election_stats(%L,%L)$q$,:ORGO,current_setting('t.e1'))) = 'ERR:forbidden');
select pg_temp.check('G13 stats report counts correctly', (public.election_stats(:A::uuid,current_setting('t.e1')::uuid)->'candidates'->>'approved')::int = 1
   and (public.election_stats(:A::uuid,current_setting('t.e1')::uuid)->>'voted')::int = 1);
select pg_temp.check('G14 manual mode leaves existing eligibility rows untouched', (public.apply_eligibility_rule(:A::uuid,current_setting('t.e1')::uuid,'{"mode":"manual"}')->>'disabled')::int = 0
   and (select count(*) from public.election_eligibility where election_id=current_setting('t.e1')::uuid and eligible)=5);
select public.apply_eligibility_rule(:A::uuid,current_setting('t.e1')::uuid,'{"mode":"grade","grades":["10"]}');

-- ---------- L: lifecycle + publishing ----------
select pg_temp.check('L1 publishing an incomplete election is blocked with a clear list',
  pg_temp.ex(format($q$select public.change_election_status(%L,%L,'scheduled')$q$,:A,current_setting('t.e2'))) = 'ERR:publish_blocked');
select pg_temp.check('L2 the blocker details name each problem', (select count(*) from jsonb_array_elements(public.publish_problems(current_setting('t.e2')::uuid)) x where x->>'code' in ('description','positions' ,'voting_rules','candidates','eligibility_rule','position_without_candidates'))>=4);
select pg_temp.check('L3 e1 still has problems: voting rules unset and a pending candidate',
  exists(select 1 from jsonb_array_elements(public.publish_problems(current_setting('t.e1')::uuid)) x where x->>'code'='voting_rules')
  and exists(select 1 from jsonb_array_elements(public.publish_problems(current_setting('t.e1')::uuid)) x where x->>'code'='pending_candidates'));
select public.update_candidate(:A::uuid,current_setting('t.c1')::uuid,'{}',array[current_setting('t.p1')::uuid,current_setting('t.p2')::uuid]);
select public.update_election(:A::uuid,current_setting('t.e1')::uuid,'{"voting_rules":{"require_all_positions":false,"require_organizer":true}}');
select pg_temp.check('L4 pending candidate blocks publishing (candidate 3 was added by an organizer)',
  exists(select 1 from jsonb_array_elements(public.publish_problems(current_setting('t.e1')::uuid)) x where x->>'code'='pending_candidates'));
select public.set_candidate_status(:A::uuid,(select id from public.candidates where election_id=current_setting('t.e1')::uuid and candidate_number=3),'approved');
select pg_temp.check('L5 all problems cleared -> checklist empty', jsonb_array_length(public.publish_problems(current_setting('t.e1')::uuid)) = 0);
select pg_temp.check('L6 draft -> ongoing refused (must be scheduled first)', pg_temp.ex(format($q$select public.change_election_status(%L,%L,'ongoing')$q$,:A,current_setting('t.e1'))) = 'ERR:invalid_transition');
select set_config('t.m', pg_temp.ex(format($q$select public.change_election_status(%L,%L,'scheduled')$q$,:A,current_setting('t.e1'))), false);
select pg_temp.check('L7 publish succeeds, published_at set, audited', current_setting('t.m')='OK'
   and (select status='scheduled' and published_at is not null from public.elections where id=current_setting('t.e1')::uuid)
   and exists(select 1 from public.audit_logs where action='election.status_changed' and target_id=current_setting('t.e1')::uuid and metadata->>'to'='scheduled'));
select pg_temp.check('L8 cannot start before the scheduled start time', pg_temp.ex(format($q$select public.change_election_status(%L,%L,'ongoing')$q$,:A,current_setting('t.e1'))) = 'ERR:before_start');
select pg_temp.check('L9 scheduled election: category is locked, title still editable', pg_temp.ex(format($q$select public.update_election(%L,%L,'{"category":"club"}')$q$,:A,current_setting('t.e1'))) like 'ERR:field_locked%'
   and pg_temp.ex(format($q$select public.update_election(%L,%L,'{"title":"Student Council 2027 (final)"}')$q$,:A,current_setting('t.e1'))) = 'OK');
select pg_temp.check('L10 public can see a scheduled election, not a draft (policy check as superuser view)', (select count(*) from public.elections where status in ('scheduled','ongoing','completed') and id=current_setting('t.e1')::uuid)=1);
update public.elections set starts_at = now() - interval '1 hour' where id=current_setting('t.e1')::uuid;  -- time passes
select set_config('t.m', pg_temp.ex(format($q$select public.change_election_status(%L,%L,'ongoing')$q$,:A,current_setting('t.e1'))), false);
select pg_temp.check('L11 start now that the window is open', current_setting('t.m')='OK' and public.election_voting_window_open(current_setting('t.e1')::uuid));
select pg_temp.check('L12 running election: structure is frozen (positions, candidates, rules)',
  pg_temp.ex(format($q$select public.save_position(%L,%L,null,'{"title":"Late Position"}')$q$,:A,current_setting('t.e1'))) = 'ERR:election_locked'
  and pg_temp.ex(format($q$select public.register_candidate(%L,%L,'{"candidate_number":7,"full_name":"Late Entry"}',array[%L::uuid])$q$,:A,current_setting('t.e1'),current_setting('t.p1'))) = 'ERR:election_locked'
  and pg_temp.ex(format($q$select public.update_election(%L,%L,'{"voting_rules":{"a":true}}')$q$,:A,current_setting('t.e1'))) like 'ERR:field_locked%'
  and pg_temp.ex(format($q$delete from public.election_positions where id=%L$q$,current_setting('t.p1'))) = 'ERR:election_locked'
  and pg_temp.ex(format($q$select public.apply_eligibility_rule(%L,%L,'{"mode":"all"}')$q$,:A,current_setting('t.e1'))) = 'ERR:election_locked');
select pg_temp.check('L13 running election: approving is locked but disqualifying (with reason) is allowed',
  pg_temp.ex(format($q$select public.set_candidate_status(%L,%L,'pending')$q$,:A,current_setting('t.c1'))) = 'ERR:election_locked'
  and pg_temp.ex(format($q$select public.set_candidate_status(%L,%L,'disqualified','Eligibility problem found')$q$,:A,(select id from public.candidates where election_id=current_setting('t.e1')::uuid and candidate_number=3))) = 'OK');
select set_config('t.m1', pg_temp.ex(format($q$select public.change_election_status(%L,%L,'paused')$q$,:A,current_setting('t.e1'))), false);
select set_config('t.m2', pg_temp.ex(format($q$select public.change_election_status(%L,%L,'paused','Technical issue')$q$,:A,current_setting('t.e1'))), false);
select pg_temp.check('L14 pause requires a reason, then closes the voting window', current_setting('t.m1')='ERR:reason_required' and current_setting('t.m2')='OK'
   and not public.election_voting_window_open(current_setting('t.e1')::uuid));
select set_config('t.m', pg_temp.ex(format($q$select public.change_election_status(%L,%L,'ongoing')$q$,:A,current_setting('t.e1'))), false);
select pg_temp.check('L15 resume works', current_setting('t.m')='OK' and public.election_voting_window_open(current_setting('t.e1')::uuid));
select pg_temp.check('L16 running election may be extended but not shortened', pg_temp.ex(format($q$select public.update_election(%L,%L,%L)$q$,:A,current_setting('t.e1'),jsonb_build_object('ends_at',(now()+interval '30 days'))::text)) = 'OK'
   and pg_temp.ex(format($q$select public.update_election(%L,%L,%L)$q$,:A,current_setting('t.e1'),jsonb_build_object('ends_at',(now()+interval '1 hour'))::text)) = 'ERR:cannot_shorten_running_election');
select set_config('t.m1', pg_temp.ex(format($q$select public.change_election_status(%L,%L,'completed')$q$,:A,current_setting('t.e1'))), false);
select set_config('t.m2', pg_temp.ex(format($q$select public.change_election_status(%L,%L,'completed','Voting period finished')$q$,:A,current_setting('t.e1'))), false);
select pg_temp.check('L17 close requires a reason, then completes and closes the window', current_setting('t.m1')='ERR:reason_required' and current_setting('t.m2')='OK'
   and not public.election_voting_window_open(current_setting('t.e1')::uuid));
select pg_temp.check('L18 completed -> ongoing impossible; completed election fully locked',
  pg_temp.ex(format($q$select public.change_election_status(%L,%L,'ongoing')$q$,:A,current_setting('t.e1'))) = 'ERR:invalid_transition'
  and pg_temp.ex(format($q$select public.update_election(%L,%L,'{"description":"changed after close"}')$q$,:A,current_setting('t.e1'))) = 'ERR:election_locked');
select pg_temp.check('L19 completed -> archived', pg_temp.ex(format($q$select public.change_election_status(%L,%L,'archived')$q$,:A,current_setting('t.e1'))) = 'OK'
   and pg_temp.ex(format($q$select public.change_election_status(%L,%L,'ongoing')$q$,:A,current_setting('t.e1'))) = 'ERR:invalid_transition');
select pg_temp.check('L20 draft -> cancelled (reason) -> archived', pg_temp.ex(format($q$select public.change_election_status(%L,%L,'cancelled','Created by mistake')$q$,:A,current_setting('t.e2'))) = 'OK'
   and pg_temp.ex(format($q$select public.change_election_status(%L,%L,'archived')$q$,:A,current_setting('t.e2'))) = 'OK');
select pg_temp.check('L21 admin of another school cannot touch this election', pg_temp.ex(format($q$select public.change_election_status(%L,%L,'cancelled','trying')$q$,:B,current_setting('t.eB'))) = 'OK'
   and pg_temp.ex(format($q$select public.change_election_status(%L,%L,'archived')$q$,:A,current_setting('t.eB'))) = 'ERR:forbidden');
select pg_temp.check('L22 every transition is in the audit log (6 transitions on this election)',
  (select count(*) from public.audit_logs where action='election.status_changed' and target_id=current_setting('t.e1')::uuid) = 6);

-- ---------- S: permissions at the database edge (RLS / grants) ----------
insert into public.elections(school_id,title,status) values ('10000000-0000-0000-0000-00000000000a','Public Sched','scheduled') returning id \gset pub_
select set_config('t.pubE', (select id::text from public.elections where title='Public Sched'), false);
select set_config('t.pubP', (select id::text from public.election_positions where false), false);
insert into public.election_positions(election_id,title) select current_setting('t.pubE')::uuid,'President';
insert into public.candidates(election_id,candidate_number,full_name,section,approval_status,status_reason) values
  (current_setting('t.pubE')::uuid,1,'Public Approved','Beta','approved','secret note'),(current_setting('t.pubE')::uuid,2,'Public Pending','Beta','pending',null);
do $$ declare names text[]; r text; ok boolean; begin
  set local role anon;
  select array_agg(title order by title) into names from public.elections;
  perform pg_temp.check('S1 anon sees only published elections (scheduled+), never draft/cancelled/archived', names = array['Public Sched']);
  select array_agg(full_name) into names from public.candidates;
  perform pg_temp.check('S2 anon sees only APPROVED candidates of published elections', names = array['Public Approved']);
  ok := false; begin perform eligibility_rule from public.elections; exception when insufficient_privilege then ok := true; end;
  perform pg_temp.check('S3 anon cannot read the private eligibility_rule column', ok);
  ok := false; begin perform status_reason from public.candidates; exception when insufficient_privilege then ok := true; end;
  perform pg_temp.check('S4 anon cannot read candidate rejection reasons', ok);
  ok := false; begin perform section from public.candidates; exception when insufficient_privilege then ok := true; end;
  perform pg_temp.check('S5 anon cannot read candidate section (kept private)', ok);
  ok := false; begin perform 1 from public.students; exception when insufficient_privilege then ok := true; end;
  perform pg_temp.check('S6 anon cannot read students', ok);
  ok := false; begin perform public.register_candidate(null,null,'{}'::jsonb,null); exception when insufficient_privilege then ok := true; end;
  perform pg_temp.check('S7 anon cannot call write functions', ok);
  ok := false; begin perform public.change_election_status(null,null,'scheduled'); exception when insufficient_privilege then ok := true; end;
  perform pg_temp.check('S8 anon cannot call lifecycle', ok);
  reset role;
end $$;
do $$ declare ok boolean; begin
  set local role authenticated;
  ok := false; begin perform public.create_election(null,null,'{}'::jsonb); exception when insufficient_privilege then ok := true; end;
  perform pg_temp.check('S9 signed-in browsers (authenticated) cannot call write functions directly', ok);
  ok := false; begin perform public.apply_eligibility_rule(null,null,'{}'::jsonb); exception when insufficient_privilege then ok := true; end;
  perform pg_temp.check('S10 authenticated cannot call eligibility functions', ok);
  reset role;
end $$;
-- organizer staff-read policy: assigned organizer sees draft candidates of THEIR election only
select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-0000000b0001","role":"authenticated"}', true);
do $$ declare n int; m int; begin
  set local role authenticated;
  select count(*) into n from public.candidates where election_id = current_setting('t.e1')::uuid;
  select count(*) into m from public.candidates where election_id = current_setting('t.eB')::uuid;
  perform pg_temp.check('S11 assigned organizer can read their election candidates, none of another election', n >= 1 and m = 0);
  reset role;
end $$;

-- ---------- report ----------
\o
select (case when ok then 'PASS' else 'FAIL' end) as result, name from t_result order by name;
select count(*) filter (where ok) as passed, count(*) filter (where not ok) as failed from t_result;
do $$ begin if exists (select 1 from t_result where not ok) then raise exception 'Phase 8 SQL tests FAILED'; end if; end $$;
rollback;
