-- Phase 8 additional indexes; run once after Phase 7. Existing Phase 2 schema holds election/candidate tables.
create index if not exists idx_election_positions_election_order on public.election_positions(election_id,sort_order);
create index if not exists idx_candidate_positions_position on public.candidate_positions(position_id);
-- No public client write policies are added. All writes require server-side authorization.
