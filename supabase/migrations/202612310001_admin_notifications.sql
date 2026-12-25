-- Which support requests each admin has marked as read in the header bell.
create table if not exists public.admin_notification_reads (
  admin_id uuid not null references public.admin_users(id) on delete cascade,
  request_id uuid not null references public.support_requests(id) on delete cascade,
  read_at timestamptz not null default now(),
  primary key (request_id, admin_id)
);
alter table public.admin_notification_reads enable row level security;
revoke all on public.admin_notification_reads from anon, authenticated;
grant select, insert on public.admin_notification_reads to service_role;
