#!/usr/bin/env bash
# Phase 7 concurrency test. FOR A DISPOSABLE / LOCAL DATABASE ONLY.
# Usage: DB=svtest PSQL="psql -q -t -A" ./phase7_concurrency_test.sh
set -u
DB=${DB:-svtest}; PSQL=${PSQL:-"psql -q -t -A"}
q() { $PSQL -d "$DB" -c "$1"; }
q "delete from auth.users where email like 'conc%@example.test'; delete from public.schools where name='Concurrency School';" >/dev/null 2>&1
q "insert into auth.users(id,email) values ('00000000-0000-0000-0000-00000000c001','conc1@example.test');
   insert into public.schools(id,name) values ('10000000-0000-0000-0000-00000000c001','Concurrency School');
   insert into public.students(id,school_id,student_id,full_name,school_email,enrollment_status)
     values ('20000000-0000-0000-0000-00000000c001','10000000-0000-0000-0000-00000000c001','CONC-1','Conc One','conc1@example.test','active');
   insert into public.elections(id,school_id,title,status) values ('30000000-0000-0000-0000-00000000c001','10000000-0000-0000-0000-00000000c001','Conc','ongoing');
   select public.create_otp_challenge('20000000-0000-0000-0000-00000000c001','30000000-0000-0000-0000-00000000c001','conc-dg',300);" >/dev/null
pass=0; fail=0
report() { if [ "$2" = "$3" ]; then echo "PASS  $1 (got $2)"; pass=$((pass+1)); else echo "FAIL  $1 (expected $3, got $2)"; fail=$((fail+1)); fi; }

# 1) 25 simultaneous verification attempts: exactly 5 may be granted
for i in $(seq 1 25); do ( q "select (public.register_otp_attempt('conc-dg')).r_ok" > /tmp/conc_att_$i.out ) & done; wait
granted=$(cat /tmp/conc_att_*.out | grep -c '^t$'); report "25 parallel attempts -> only 5 granted" "$granted" 5
rm -f /tmp/conc_att_*.out

# 2) fresh challenge, 25 simultaneous consumes: exactly 1 may succeed (replay protection)
q "select public.create_otp_challenge('20000000-0000-0000-0000-00000000c001','30000000-0000-0000-0000-00000000c001','conc-dg2',300)" >/dev/null
for i in $(seq 1 25); do ( q "select public.consume_otp_challenge('conc-dg2')" > /tmp/conc_con_$i.out ) & done; wait
won=$(cat /tmp/conc_con_*.out | grep -c '^t$'); report "25 parallel consumes -> exactly 1 wins" "$won" 1
rm -f /tmp/conc_con_*.out

# 3) 30 simultaneous OTP requests for one student: the 3/hour cap holds (cooldown disabled for the race)
for i in $(seq 1 30); do ( q "select public.hit_rate_limit('conc-key',3,3600,0)" > /tmp/conc_rl_$i.out ) & done; wait
ok=$(cat /tmp/conc_rl_*.out | grep -c '^t$'); report "30 parallel requests -> only 3 allowed per hour" "$ok" 3
rm -f /tmp/conc_rl_*.out

# 4) 25 simultaneous session confirmations of one token: exactly 1 wins
q "select public.issue_student_session('20000000-0000-0000-0000-00000000c001','30000000-0000-0000-0000-00000000c001','conc-s1',900)" >/dev/null
for i in $(seq 1 25); do ( q "select public.confirm_student_session('conc-s1','conc-new-$i',900)" > /tmp/conc_ses_$i.out ) & done; wait
won=$(cat /tmp/conc_ses_*.out | grep -c '^t$'); report "25 parallel confirmations -> exactly 1 wins" "$won" 1
rm -f /tmp/conc_ses_*.out

q "delete from public.student_verification_sessions where student_id='20000000-0000-0000-0000-00000000c001';
   delete from public.verification_challenges where student_id='20000000-0000-0000-0000-00000000c001';
   delete from public.student_rate_limits where key='conc-key';
   delete from public.elections where id='30000000-0000-0000-0000-00000000c001';
   delete from public.students where id='20000000-0000-0000-0000-00000000c001';
   delete from public.schools where id='10000000-0000-0000-0000-00000000c001';
   delete from auth.users where id='00000000-0000-0000-0000-00000000c001';" >/dev/null
echo "---- $pass passed, $fail failed"; [ "$fail" = 0 ]
