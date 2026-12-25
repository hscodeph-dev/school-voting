-- Student photos: private bucket, read through short-lived signed URLs by the server.
alter table public.students add column if not exists photo_path text;
insert into storage.buckets (id, name, public) values ('student-photos', 'student-photos', false) on conflict (id) do nothing;
