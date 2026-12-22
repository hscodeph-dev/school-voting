-- Phase 10 tests. DISPOSABLE DATABASE ONLY. Fictional data. Ends with ROLLBACK.
\set ON_ERROR_STOP on
begin;
set local session_replication_role = replica;
insert into public.schools(id,name) values ('10000000-0000-0000-0000-0000000000a1','Results School');
insert into public.elections(id,school_id,title,status,starts_at,ends_at,results_visibility) values
 ('31000000-0000-0000-0000-0000000000a1','10000000-0000-0000-0000-0000000000a1','R','ongoing',now()-interval '1 day',now()+interval '1 day','public');
insert into public.election_positions(id,election_id,title,max_selections,allow_abstain) values
 ('41000000-0000-0000-0000-0000000000a1','31000000-0000-0000-0000-0000000000a1','President',1,true),
 ('41000000-0000-0000-0000-0000000000a2','31000000-0000-0000-0000-0000000000a1','Board',2,true);
insert into public.candidates(id,election_id,candidate_number,full_name,approval_status)
 select ('51000000-0000-0000-0000-0000000000a'||i)::uuid,'31000000-0000-0000-0000-0000000000a1',i,'C'||i,'approved' from generate_series(1,4) i;
insert into public.candidate_positions(election_id,candidate_id,position_id)
 select '31000000-0000-0000-0000-0000000000a1',('51000000-0000-0000-0000-0000000000a'||i)::uuid,
        ('41000000-0000-0000-0000-0000000000a'||case when i<3 then 1 else 2 end)::uuid from generate_series(1,4) i;
set local session_replication_role = origin;

create function pg_temp.vote(a int, b int) returns void language plpgsql as $$
begin
  for i in a..b loop
    perform public.phase9_submit_ballot('31000000-0000-0000-0000-0000000000a1', decode(lpad(to_hex(i),64,'0'),'hex'),
      case when i % 5 = 0 then '[]'::jsonb else
      '[{"position_id":"41000000-0000-0000-0000-0000000000a1","candidate_ids":["51000000-0000-0000-0000-0000000000a1"]},
        {"position_id":"41000000-0000-0000-0000-0000000000a2","candidate_ids":["51000000-0000-0000-0000-0000000000a3","51000000-0000-0000-0000-0000000000a4"]}]'::jsonb end);
  end loop;
end $$;
create function pg_temp.is(label text, got text, want text) returns void language plpgsql as $$
begin
  if got is distinct from want then raise exception 'FAIL %: got %, want %', label, got, want; end if;
  raise notice 'PASS %', label;
end $$;
create function pg_temp.pub(force boolean default false) returns text language sql as
 $$ select public.phase10_publish('31000000-0000-0000-0000-0000000000a1', force) $$;
create function pg_temp.r() returns jsonb language sql as
 $$ select public.phase10_read('31000000-0000-0000-0000-0000000000a1') $$;

select pg_temp.vote(1,19);
select pg_temp.is('disabled by default', pg_temp.pub(), 'disabled');
insert into public.result_publication_settings(election_id,publish_candidate_totals) values ('31000000-0000-0000-0000-0000000000a1',true);
select pg_temp.is('19 ballots suppressed', pg_temp.pub(), 'below_threshold');
select pg_temp.vote(20,20);
select pg_temp.is('20th ballot publishes', pg_temp.pub(), 'published');
select pg_temp.is('abstentions count for turnout, not candidates', (pg_temp.r()->>'ballots')||'/'||(pg_temp.r()->'positions'->0->>'answered'), '20/16');
select pg_temp.is('multi-choice totals', (select string_agg(c->>'votes', ',') from jsonb_array_elements(pg_temp.r()->'positions') p, jsonb_array_elements(p->'candidates') c), '16,16,16,0');
select pg_temp.vote(21,39);
select pg_temp.is('batch of 19 held back', pg_temp.pub(), 'waiting_for_batch');
select pg_temp.vote(40,40);
select pg_temp.is('batch of 20 publishes', pg_temp.pub(), 'published');
do $$ begin
  begin perform pg_temp.vote(1,1); raise exception 'FAIL replay accepted';
  exception when others then if sqlerrm <> 'token_spent' then raise; end if; raise notice 'PASS replay rejected'; end;
end $$;
do $$ begin
  begin
    perform public.phase9_submit_ballot('31000000-0000-0000-0000-0000000000a1', decode(repeat('ee',32),'hex'),
      '[{"position_id":"41000000-0000-0000-0000-0000000000a1","candidate_ids":["51000000-0000-0000-0000-0000000000a3"]}]');
    raise exception 'FAIL wrong position accepted';
  exception when others then if sqlerrm <> 'invalid_candidate' then raise; end if; raise notice 'PASS wrong position rejected'; end;
end $$;
select pg_temp.is('rejected ballots leave no row', (select count(*)::text from public.ballots where election_id='31000000-0000-0000-0000-0000000000a1'), '40');
select pg_temp.vote(41,41);
select set_config('app.status_change','1',true);
update public.elections set status='completed' where id='31000000-0000-0000-0000-0000000000a1';
select pg_temp.is('final differing by 1 is held', pg_temp.pub(), 'needs_admin_review');
select pg_temp.is('admin override publishes final', pg_temp.pub(true), 'published');
select pg_temp.is('final equals accepted ballots', (pg_temp.r()->>'ballots')||' '||(pg_temp.r()->>'isFinal'), '41 true');
select pg_temp.is('final is frozen', pg_temp.pub(true), 'unchanged');
update public.elections set results_visibility='hidden' where id='31000000-0000-0000-0000-0000000000a1';
select pg_temp.is('hidden hides at once', coalesce(pg_temp.r()::text,'null'), 'null');
select pg_temp.is('anon cannot call or read private objects', concat(
  has_function_privilege('anon','public.phase10_read(uuid)','execute'), has_function_privilege('anon','public.phase10_publish(uuid,boolean)','execute'),
  has_table_privilege('anon','public.ballots','select'), has_table_privilege('anon','public.ballot_selections','select'),
  has_table_privilege('anon','public.result_publications','select'), has_table_privilege('anon','public.result_notices','insert')), 'ffffff');
rollback;
