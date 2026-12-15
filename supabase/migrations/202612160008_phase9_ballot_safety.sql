-- Apply once in a disposable Supabase development project after prior migrations.
-- No voting RPC is enabled by this migration.
revoke all on public.ballots, public.ballot_selections, public.voting_authorizations from anon,authenticated;
alter table public.ballots enable row level security;
alter table public.ballot_selections enable row level security;
alter table public.voting_authorizations enable row level security;
