-- Allow a minimum of 5 ballots per published batch (was 20). The default stays 20.
-- Smaller batches make it easier to infer how individual students voted.
alter table public.result_publication_settings
  drop constraint if exists result_publication_settings_minimum_cohort_size_check;
alter table public.result_publication_settings
  add constraint result_publication_settings_minimum_cohort_size_check check (minimum_cohort_size >= 5);
