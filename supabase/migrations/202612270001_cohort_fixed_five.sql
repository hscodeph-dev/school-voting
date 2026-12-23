-- Minimum ballots per batch is 5 for every election.
alter table public.result_publication_settings
  drop constraint if exists result_publication_settings_minimum_cohort_size_check;
update public.result_publication_settings set minimum_cohort_size = 5 where minimum_cohort_size <> 5;
alter table public.result_publication_settings alter column minimum_cohort_size set default 5;
alter table public.result_publication_settings
  add constraint result_publication_settings_minimum_cohort_size_check check (minimum_cohort_size = 5);
