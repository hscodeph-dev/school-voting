-- Apply once in a disposable project after Phases 1-9 migrations.
-- Private settings and snapshots; no direct public vote counting enabled.
create table public.result_publication_settings (
 election_id uuid primary key references public.elections(id),
 publish_candidate_totals boolean not null default false,
 minimum_cohort_size integer not null default 20 check(minimum_cohort_size >= 20),
 publish_after timestamptz,
 updated_at timestamptz not null default now()
);
alter table public.result_publication_settings enable row level security;
revoke all on public.result_publication_settings from anon,authenticated;
create table public.result_aggregate_snapshots (
 id uuid primary key default gen_random_uuid(),
 election_id uuid not null references public.elections(id),
 position_id uuid not null,
 candidate_id uuid not null,
 vote_count bigint not null check(vote_count>=0),
 published_at timestamptz,
 foreign key(position_id,election_id) references public.election_positions(id,election_id),
 foreign key(candidate_id,election_id) references public.candidates(id,election_id),
 unique(election_id,position_id,candidate_id)
);
alter table public.result_aggregate_snapshots enable row level security;
revoke all on public.result_aggregate_snapshots from anon,authenticated;
create index on public.result_aggregate_snapshots(election_id,published_at);
