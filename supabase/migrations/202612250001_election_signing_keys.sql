-- Per-election ballot signing keys, encrypted by the app server before they are stored.
create table if not exists public.election_signing_keys (
  election_id uuid primary key references public.elections(id) on delete cascade,
  encrypted_key text not null,
  created_at timestamptz not null default now()
);
alter table public.election_signing_keys enable row level security;
revoke all on public.election_signing_keys from anon, authenticated;
grant select, insert, update, delete on public.election_signing_keys to service_role;
