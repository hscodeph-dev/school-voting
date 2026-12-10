-- Enable RLS everywhere and begin from a closed posture.
do $$ declare t text; begin
 foreach t in array array['schools','admin_users','organizer_users','role_permissions','students','elections','election_positions','candidates','candidate_positions','election_eligibility','organizer_assignments','organizer_availability','verification_challenges','voting_authorizations','ballots','ballot_selections','election_statistics','announcements','support_requests','page_hero_settings','page_hero_versions','page_content','website_branding','media_assets','audit_logs','security_events','system_settings'] loop
  execute format('alter table public.%I enable row level security',t);
 end loop;
end $$;
-- Avoid exposing sensitive tables even if a future policy is accidentally added.
revoke all on public.ballots, public.ballot_selections, public.verification_challenges, public.voting_authorizations, public.audit_logs, public.security_events from anon, authenticated;
-- These helpers read role tables under their owner; caller cannot modify them.
create or replace function public.is_school_admin(p_school uuid)
returns boolean language sql stable security definer set search_path = '' as $$
 select exists(select 1 from public.admin_users a where a.id = (select auth.uid()) and a.school_id=p_school and a.active)
$$;
create or replace function public.is_assigned_organizer(p_election uuid)
returns boolean language sql stable security definer set search_path = '' as $$
 select exists(select 1 from public.organizer_assignments oa
 join public.organizer_users ou on ou.id=oa.organizer_id
 join public.elections e on e.id=oa.election_id and e.school_id=ou.school_id
 where oa.election_id=p_election and oa.organizer_id=(select auth.uid()) and oa.active and ou.active)
$$;
revoke all on function public.is_school_admin(uuid), public.is_assigned_organizer(uuid) from public, anon;
grant execute on function public.is_school_admin(uuid), public.is_assigned_organizer(uuid) to authenticated;
-- No public student lookup. Authenticated admins can read their school; organizers only scoped election eligibility.
create policy school_admin_read on public.schools for select to authenticated using (public.is_school_admin(id));
create policy admin_self_read on public.admin_users for select to authenticated using (id=(select auth.uid()));
create policy organizer_self_read on public.organizer_users for select to authenticated using (id=(select auth.uid()) or public.is_school_admin(school_id));
create policy students_admin_read on public.students for select to authenticated using (public.is_school_admin(school_id));
create policy eligibility_admin_read on public.election_eligibility for select to authenticated using (public.is_school_admin(school_id));
create policy eligibility_organizer_read on public.election_eligibility for select to authenticated using (public.is_assigned_organizer(election_id));
create policy elections_public_read on public.elections for select to anon, authenticated using (status in ('scheduled','ongoing','completed'));
create policy elections_admin_read on public.elections for select to authenticated using (public.is_school_admin(school_id) or public.is_assigned_organizer(id));
create policy positions_public_read on public.election_positions for select to anon, authenticated using (exists(select 1 from public.elections e where e.id=election_id and e.status in ('scheduled','ongoing','completed')));
create policy candidates_public_read on public.candidates for select to anon, authenticated using (approval_status='approved' and exists(select 1 from public.elections e where e.id=election_id and e.status in ('scheduled','ongoing','completed')));
create policy candidate_positions_public_read on public.candidate_positions for select to anon, authenticated using (exists(select 1 from public.candidates c join public.elections e on e.id=c.election_id where c.id=candidate_id and c.approval_status='approved' and e.status in ('scheduled','ongoing','completed')));
create policy announcements_public_read on public.announcements for select to anon, authenticated using (published_at is not null and published_at<=now());
create policy hero_public_read on public.page_hero_settings for select to anon, authenticated using (published);
create policy page_content_public_read on public.page_content for select to anon, authenticated using (published);
-- Other tables have no client read/write policies. In particular ballot tables are closed.
-- Administrative writes and organizer writes will be exposed through narrowly scoped server endpoints in later phases.
-- No policy for INSERT/UPDATE/DELETE is intentional in Phase 2.
