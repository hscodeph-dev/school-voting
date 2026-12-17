#!/usr/bin/env bash
# Phase 9 concurrency test. FOR A DISPOSABLE / LOCAL DATABASE ONLY. Fictional data, cleaned up at the end.
# Usage: DB=svtest PSQL="psql -q -t -A" ./phase9_concurrency_test.sh
set -u
DB=${DB:-svtest}; PSQL=${PSQL:-"psql -q -t -A"}
q()  { $PSQL -d "$DB" -c "$1"; }
qf() { $PSQL -d "$DB" -f "$1"; }
pass=0; fail=0
report() { if [ "$2" = "$3" ]; then echo "PASS  $1 (got $2)"; pass=$((pass+1)); else echo "FAIL  $1 (expected $3, got $2)"; fail=$((fail+1)); fi; }

SCH=10000000-0000-0000-0000-0000000000c9
STU=20000000-0000-0000-0000-0000000000c9
ELE=30000000-0000-0000-0000-0000000000c9
POS=40000000-0000-0000-0000-0000000000c9
CAN=50000000-0000-0000-0000-0000000000c9
TOK=$(printf '%064x' 4242)   # fixed fictional 32-byte token key (hex)

cleanup() {
  q "set session_replication_role = replica;
     delete from public.ballot_selections where election_id='$ELE';
     delete from public.ballots where election_id='$ELE';
     delete from public.spent_ballot_tokens where election_id='$ELE';
     delete from public.candidate_positions where election_id='$ELE';
     delete from public.candidates where election_id='$ELE';
     delete from public.election_positions where election_id='$ELE';
     delete from public.election_eligibility where election_id='$ELE';
     delete from public.elections where id='$ELE';
     delete from public.students where id='$STU';
     delete from public.schools where id='$SCH';" >/dev/null 2>&1
}
cleanup

# committed fixtures (replica mode bypasses the guard triggers for setup only)
q "set session_replication_role = replica;
   insert into public.schools(id,name) values ('$SCH','Concurrency School');
   insert into public.students(id,school_id,student_id,full_name,school_email,enrollment_status)
     values ('$STU','$SCH','CONC-9','Conc Nine','conc9@example.test','active');
   insert into public.elections(id,school_id,title,status,starts_at,ends_at)
     values ('$ELE','$SCH','Conc Election','ongoing', now()-interval '1 day', now()+interval '1 day');
   insert into public.election_positions(id,election_id,title,sort_order,min_selections,max_selections,allow_abstain)
     values ('$POS','$ELE','President',1,1,1,false);
   insert into public.candidates(id,election_id,candidate_number,full_name,approval_status)
     values ('$CAN','$ELE',1,'Cand C','approved');
   insert into public.candidate_positions(election_id,candidate_id,position_id) values ('$ELE','$CAN','$POS');
   insert into public.election_eligibility(election_id,school_id,student_id,eligible)
     values ('$ELE','$SCH','$STU',true);" >/dev/null

BALLOT_SQL="select public.phase9_submit_ballot('$ELE', decode('$TOK','hex'),
  '[{\"position_id\":\"$POS\",\"candidate_ids\":[\"$CAN\"]}]')"

# 1) 50 simultaneous submissions with ONE token: exactly one may succeed
for i in $(seq 1 50); do ( q "$BALLOT_SQL" >/dev/null 2>/tmp/p9_sub_err_$i.txt && echo ok > /tmp/p9_sub_$i.out || echo fail > /tmp/p9_sub_$i.out ) & done; wait
ok=$(cat /tmp/p9_sub_*.out | grep -c '^ok$')
report "50 parallel submissions with one token -> exactly 1 accepted" "$ok" 1
rejected_for_spend=$(cat /tmp/p9_sub_err_*.txt | grep -c 'token_spent')
report "the other 49 are refused as token_spent" "$rejected_for_spend" 49
rm -f /tmp/p9_sub_*.out /tmp/p9_sub_err_*.txt

# 2) exactly one ballot, one selection and one spent token were stored: no partial rows
b=$(q "select count(*) from public.ballots where election_id='$ELE'" | tr -d ' ')
report "exactly one ballot recorded" "$b" 1
s=$(q "select count(*) from public.ballot_selections where election_id='$ELE'" | tr -d ' ')
report "exactly one selection row recorded (no partial ballot)" "$s" 1
t=$(q "select count(*) from public.spent_ballot_tokens where election_id='$ELE'" | tr -d ' ')
report "exactly one spent token recorded" "$t" 1

# 3) 50 simultaneous issuance claims for ONE student: exactly one may succeed
for i in $(seq 1 50); do ( q "select public.phase9_claim_ballot_token('$ELE','$STU')" > /tmp/p9_claim_$i.out ) & done; wait
won=$(cat /tmp/p9_claim_*.out | grep -c '^t$')
report "50 parallel issuance claims for one student -> exactly 1 granted" "$won" 1
rm -f /tmp/p9_claim_*.out

# 4) a rolled-back (invalid) ballot in parallel must leave nothing behind
for i in $(seq 1 20); do ( q "select public.phase9_submit_ballot('$ELE', decode('$(printf '%064x' $((9000+i)))','hex'),
  '[{\"position_id\":\"$POS\",\"candidate_ids\":[]}]')" >/dev/null 2>&1 ) & done; wait
b2=$(q "select count(*) from public.ballots where election_id='$ELE'" | tr -d ' ')
report "20 parallel invalid ballots (blank required position) leave ballot count unchanged" "$b2" 1
t2=$(q "select count(*) from public.spent_ballot_tokens where election_id='$ELE'" | tr -d ' ')
report "...and spend no tokens" "$t2" 1

cleanup
echo "---- $pass passed, $fail failed"
[ "$fail" -eq 0 ]
