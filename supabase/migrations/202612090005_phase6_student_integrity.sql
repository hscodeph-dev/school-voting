-- Apply once after Phase 2 and Phase 3 migrations. Check for existing case-insensitive duplicates first.
create unique index students_school_student_id_ci on public.students(school_id,lower(student_id));
create unique index students_school_email_ci on public.students(school_id,lower(school_email));
