-- Organizer accounts created by a Super Admin start with a temporary password.
-- must_change_password makes the organizer choose their own password before they can use the portal.
-- Enforced on the server (pages and API routes), not only in the browser.
-- Existing organizers default to FALSE so nobody is locked out by this migration.
-- To force a change for everyone: update public.organizer_users set must_change_password = true;
-- Apply BEFORE deploying the matching code. Idempotent.

alter table public.organizer_users
  add column if not exists must_change_password boolean not null default false;
