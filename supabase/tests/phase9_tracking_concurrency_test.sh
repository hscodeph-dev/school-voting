#!/usr/bin/env bash
# Phase 9 vote-tracking concurrency test. FOR A DISPOSABLE / LOCAL DATABASE ONLY. Fictional data, cleaned up at the end.
# Usage: DB=svtest PSQL="psql -q -t -A" ./phase9_tracking_concurrency_test.sh
set -u
DB=${DB:-svtest}; PSQL=${PSQL:-"psql -q -t -A"}
q() { $PSQL -d "$DB" -c "$1"; }
pass=0; fail=0
report() { if [ "$2" = "$3" ]; then echo "PASS  $1 (got $2)"; pass=$((pass+1)); else echo "FAIL  $1 (expected $3, got $2)"; fail=$((fail+1)); fi; }

SCH=10000000-0000-0000-0000-0000000000d9
STU=20000000-0000-0000-0000-0000000000d9
ELE=30000000-0000-0000-0000-0000000000d9
TMP=$(mktemp -d)

cleanup() {
  q "set session_replication_role = replica;
     delete from public.election_eligibility where election_id='$ELE';
     delete from public.elections where id='$ELE';
     delete from public.students where id='$STU';
     delete from public.schools where id='$SCH';" >/dev/null 2>&1
  rm -rf "$TMP"
}
trap cleanup EXIT
cleanup; TMP=$(mktemp -d)

q "set session_replication_role = replica;
   insert into public.schools(id,name) values ('$SCH','Tracking Concurrency School');
   insert into public.students(id,school_id,student_id,full_name,school_email,enrollment_status)
     values ('$STU','$SCH','TRKC-9','Trk Nine','trkc9@example.test','active');
   insert into public.elections(id,school_id,title,status,starts_at,ends_at)
     values ('$ELE','$SCH','Trk Election','ongoing', now()-interval '1 day', now()+interval '1 day');
   insert into public.election_eligibility(election_id,school_id,student_id,eligible)
     values ('$ELE','$SCH','$STU',true);" >/dev/null

mkfailed() {  # a student whose attempt failed: issued 2 hours ago, never confirmed
  q "set session_replication_role = replica;
     update public.election_eligibility set ballot_token_issued=true, ballot_completed=false, ballot_clear_count=0,
            ballot_issued_bucket = now() - interval '2 hours' where election_id='$ELE' and student_id='$STU';" >/dev/null
}

# --- 1. 20 parallel clears of one failed student: exactly one wins ---
mkfailed
for i in $(seq 1 20); do ( $PSQL -d "$DB" -c "select public.phase9_clear_failed_ballot('$ELE','$STU',true)" > "$TMP/clear_$i" ) & done; wait
report "20 parallel clears -> exactly 1 cleared" "$(cat $TMP/clear_* | grep -c '^cleared$')" 1
report "the other 19 are refused as not_failed" "$(cat $TMP/clear_* | grep -c '^not_failed$')" 19
report "clear count is exactly 1" "$(q "select ballot_clear_count from public.election_eligibility where election_id='$ELE' and student_id='$STU'")" 1

# --- 2. after a clear, 20 parallel issuance claims: exactly one granted ---
for i in $(seq 1 20); do ( $PSQL -d "$DB" -c "select public.phase9_claim_ballot_token('$ELE','$STU')" > "$TMP/claim_$i" ) & done; wait
report "20 parallel claims after a clear -> exactly 1 granted" "$(cat $TMP/claim_* | grep -c '^t$')" 1
report "student is issued again with a fresh bucket" "$(q "select (ballot_token_issued and ballot_issued_bucket is not null and not ballot_completed) from public.election_eligibility where election_id='$ELE' and student_id='$STU'")" t

# --- 3. a clear racing a late completion never leaves a contradictory state ---
bad=0; clear_won=0; complete_won=0
for i in $(seq 1 25); do
  mkfailed
  ( $PSQL -d "$DB" -c "select public.phase9_clear_failed_ballot('$ELE','$STU',true)" > "$TMP/r_clear" ) &
  ( $PSQL -d "$DB" -c "select public.phase9_complete_ballot('$ELE','$STU')" > "$TMP/r_comp" ) &
  wait
  state=$(q "select ballot_token_issued::text || ',' || ballot_completed::text from public.election_eligibility where election_id='$ELE' and student_id='$STU'")
  c=$(cat "$TMP/r_clear"); k=$(cat "$TMP/r_comp")
  # Allowed outcomes: complete won (issued,completed) or clear won (not issued, not completed).
  # Completion can also land AFTER a clear: it then returns false because the student is no longer issued.
  case "$state" in
    "true,true")   [ "$c" = "already_complete" ] && complete_won=$((complete_won+1)) || bad=$((bad+1)) ;;
    "false,false") [ "$c" = "cleared" ] && clear_won=$((clear_won+1)) || bad=$((bad+1)) ;;
    *) bad=$((bad+1)) ;;
  esac
done
report "25 clear-vs-complete races leave a consistent state every time" "$bad" 0
echo "      (complete won $complete_won times, clear won $clear_won times)"

echo "---- $pass passed, $fail failed"
[ "$fail" = 0 ]
