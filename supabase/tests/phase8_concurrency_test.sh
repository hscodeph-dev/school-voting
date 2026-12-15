#!/usr/bin/env bash
# Phase 8 concurrency test. FOR A DISPOSABLE / LOCAL DATABASE ONLY.
# Usage: DB=svtest PSQL="psql -q -t -A" ./phase8_concurrency_test.sh
set -u
DB=${DB:-svtest}; PSQL=${PSQL:-"psql -q -t -A"}
q() { $PSQL -d "$DB" -c "$1"; }
A=00000000-0000-0000-0000-0000000c0001; S=10000000-0000-0000-0000-0000000c000a
q "delete from auth.users where id='$A'; delete from public.schools where id='$S';" >/dev/null 2>&1
q "insert into auth.users(id,email) values ('$A','conc8@example.test');
   insert into public.schools(id,name) values ('$S','Concurrency8 School');
   insert into public.admin_users(id,school_id,username,full_name,active) values ('$A','$S','conc8','Conc Admin',true);
   insert into public.students(school_id,student_id,full_name,grade,school_email,enrollment_status)
     select '$S','C8-'||n,'Conc Student '||n,'10','c8_'||n||'@example.test','active' from generate_series(1,30) n;" >/dev/null
E=$(q "select public.create_election('$A','$S','{\"title\":\"Concurrency Election\",\"starts_at\":\"2031-01-01T00:00:00Z\",\"ends_at\":\"2031-01-05T00:00:00Z\"}')")
P=$(q "select public.save_position('$A','$E',null,'{\"title\":\"President\"}')")
pass=0; fail=0
report() { if [ "$2" = "$3" ]; then echo "PASS  $1 (got $2)"; pass=$((pass+1)); else echo "FAIL  $1 (expected $3, got $2)"; fail=$((fail+1)); fi; }

# 1) 20 parallel registrations of the SAME candidate number: exactly one wins, no orphan rows
for i in $(seq 1 20); do ( q "select public.register_candidate('$A','$E','{\"candidate_number\":5,\"full_name\":\"Race Candidate $i\"}',array['$P'::uuid])" > /tmp/c8_a_$i.out 2>&1 ) & done; wait
ok=$(cat /tmp/c8_a_*.out | grep -Ec '^[0-9a-f-]{36}$'); dup=$(cat /tmp/c8_a_*.out | grep -c 'ERR:duplicate_candidate_number')
report "20 parallel registrations, same number -> exactly 1 succeeds" "$ok" 1
report "...and the other 19 get 'duplicate candidate number'" "$dup" 19
report "...leaving exactly 1 candidate and 1 position link (no partial rows)" "$(q "select (select count(*) from public.candidates where election_id='$E') || '/' || (select count(*) from public.candidate_positions where election_id='$E')")" "1/1"
rm -f /tmp/c8_a_*.out

# 2) 20 parallel registrations with DIFFERENT numbers: all succeed, every candidate has its link
for i in $(seq 11 30); do ( q "select public.register_candidate('$A','$E','{\"candidate_number\":$i,\"full_name\":\"Distinct Candidate $i\"}',array['$P'::uuid])" > /tmp/c8_b_$i.out 2>&1 ) & done; wait
ok=$(cat /tmp/c8_b_*.out | grep -Ec '^[0-9a-f-]{36}$'); report "20 parallel registrations, distinct numbers -> all 20 succeed" "$ok" 20
report "...each with exactly one position link" "$(q "select count(*) from public.candidates c where c.election_id='$E' and c.candidate_number>=11 and (select count(*) from public.candidate_positions cp where cp.candidate_id=c.id)=1")" 20
rm -f /tmp/c8_b_*.out

# 3) 15 parallel cancellations of the same draft: exactly one wins, exactly one audit row
for i in $(seq 1 15); do ( q "select public.change_election_status('$A','$E','cancelled','parallel cancel $i')" > /tmp/c8_c_$i.out 2>&1 ) & done; wait
won=$(cat /tmp/c8_c_*.out | grep -c 'cancelled'); bad=$(cat /tmp/c8_c_*.out | grep -c 'ERR:invalid_transition')
report "15 parallel cancellations -> exactly 1 wins" "$won" 1
report "...the other 14 are refused as invalid transitions" "$bad" 14
report "...and exactly one status audit row is written" "$(q "select count(*) from public.audit_logs where action='election.status_changed' and target_id='$E'")" 1
rm -f /tmp/c8_c_*.out

# 4) 12 parallel 'apply eligibility rule' on a fresh draft election: no duplicate eligibility rows
E2=$(q "select public.create_election('$A','$S','{\"title\":\"Eligibility Race\",\"starts_at\":\"2031-01-01T00:00:00Z\",\"ends_at\":\"2031-01-05T00:00:00Z\"}')")
for i in $(seq 1 12); do ( q "select public.apply_eligibility_rule('$A','$E2','{\"mode\":\"all\"}')" > /tmp/c8_d_$i.out 2>&1 ) & done; wait
report "12 parallel eligibility applications -> exactly 30 rows, no duplicates" "$(q "select count(*)||'/'||count(distinct student_id) from public.election_eligibility where election_id='$E2'")" "30/30"
rm -f /tmp/c8_d_*.out

q "alter table public.elections disable trigger trg_guard_election_status;
   delete from public.audit_logs where school_id='$S';
   delete from public.election_eligibility where school_id='$S';
   delete from public.candidate_positions where election_id in ('$E','$E2');
   delete from public.candidates where election_id in ('$E','$E2');
   delete from public.election_positions where election_id in ('$E','$E2');
   delete from public.elections where school_id='$S';
   alter table public.elections enable trigger trg_guard_election_status;
   delete from public.students where school_id='$S'; delete from public.admin_users where id='$A';
   delete from public.schools where id='$S'; delete from auth.users where id='$A';" >/dev/null 2>&1
echo "---- $pass passed, $fail failed"; [ "$fail" = 0 ]
