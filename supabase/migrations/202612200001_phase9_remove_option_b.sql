-- Phase 9: remove the abandoned "Option B" (hashed cookie token) objects.
-- The project uses blind-signature ballots (202612170010_phase9_anonymous_ballots.sql).
-- Idempotent: safe on databases that never had Option B and on ones that did.
-- Apply once, in a disposable project first.

drop function if exists public.submit_ballot(text, jsonb);
drop function if exists public.issue_voting_token(uuid, uuid, text);
drop table if exists public.voting_tokens;

-- Option B dropped public.voting_authorizations. Nothing in the blind-signature design uses it,
-- so it is intentionally NOT recreated.
