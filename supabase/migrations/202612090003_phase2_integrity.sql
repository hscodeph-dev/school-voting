-- Additional cross-entity integrity constraints and indexes.
-- A ballot selection must refer to the ballot's election, even if inserted by a privileged role.
alter table public.ballots add constraint ballots_id_election_unique unique(id,election_id);
alter table public.ballot_selections add constraint selections_ballot_same_election foreign key(ballot_id,election_id) references public.ballots(id,election_id) on delete cascade;
-- A support request or announcement must refer to an election from its own school.
alter table public.announcements add constraint announcements_election_school_fk foreign key(election_id,school_id) references public.elections(id,school_id);
alter table public.support_requests add constraint support_election_school_fk foreign key(election_id,school_id) references public.elections(id,school_id);
-- Organizer assignments must never cross school boundaries.
create or replace function public.assert_assignment_same_school() returns trigger language plpgsql set search_path = '' as $$
begin
 if not exists(select 1 from public.organizer_users o join public.elections e on e.school_id=o.school_id where o.id=new.organizer_id and e.id=new.election_id) then
  raise exception 'Organizer and election must belong to same school';
 end if;
 return new;
end $$;
create trigger trg_assignment_same_school before insert or update on public.organizer_assignments for each row execute function public.assert_assignment_same_school();
-- Guard immutability of an eligibility record's election/student identity.
create or replace function public.protect_eligibility_identity() returns trigger language plpgsql set search_path = '' as $$
begin
 if (new.election_id,new.student_id,new.school_id) is distinct from (old.election_id,old.student_id,old.school_id) then
  raise exception 'Eligibility identity is immutable';
 end if;
 return new;
end $$;
create trigger trg_eligibility_identity before update on public.election_eligibility for each row execute function public.protect_eligibility_identity();
