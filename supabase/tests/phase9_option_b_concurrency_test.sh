#!/usr/bin/env bash
# Phase 9 Option B concurrency test. DISPOSABLE / LOCAL DATABASE ONLY.
# Creates committed fictional data, then fires N parallel submissions that all use ONE token.
# Expected: exactly one succeeds; the rest fail with invalid_token; one ballot exists.
# Usage: DB=<disposable_db> PSQL="psql -h localhost -U postgres" ./phase9_option_b_concurrency_test.sh
set -euo pipefail
DB="${DB:?set DB to a disposable database}"; PSQL="${PSQL:-psql}"; N="${N:-50}"
E=21000000-0000-0000-0000-00000000c0de; S=24000000-0000-0000-0000-00000000c0de
P=22000000-0000-0000-0000-00000000c0de; C=23000000-0000-0000-0000-00000000c0de
SCH=20000000-0000-0000-0000-00000000c0de; TOKHASH=$(echo -n conc-token | sha256sum | cut -c1-64)
$PSQL -q -v ON_ERROR_STOP=1 -d "$DB" <<SQL
insert into public.schools(id,name) values ('$SCH','Fictional Concurrency School') on conflict do nothing;
insert into public.elections(id,school_id,title,category,status) values ('$E','$SCH','Concurrency Test','custom','draft');
insert into public.election_positions(id,election_id,title,min_selections,max_selections,allow_abstain) values ('$P','$E','Concurrency Position',1,1,false);
insert into public.candidates(id,election_id,candidate_number,full_name,approval_status) values ('${C}','$E',1,'Fictional Candidate','approved');
insert into public.candidate_positions(election_id,candidate_id,position_id) values ('$E','${C}','$P');
insert into public.students(id,school_id,student_id,full_name,grade,section,school_email,enrollment_status) values ('$S','$SCH','CONC-1','Fictional Student','10','Alpha','conc@x.test','active');
select set_config('app.status_change','1',false);
update public.elections set status='scheduled' where id='$E';
update public.elections set status='ongoing' where id='$E';
insert into public.election_eligibility(election_id,school_id,student_id,eligible,consumed) values ('$E','$SCH','$S',true,false);
select public.issue_voting_token('$E','$S','$TOKHASH');
SQL
echo "Firing $N parallel submissions with one token..."
tmp=$(mktemp -d)
for i in $(seq 1 "$N"); do
  ( $PSQL -q -t -A -d "$DB" -c "select public.submit_ballot('$TOKHASH', '[{\"position_id\":\"$P\",\"candidate_id\":\"${C}\"}]'::jsonb)" >"$tmp/$i.out" 2>"$tmp/$i.err" || true ) &
done
wait
ok=$(grep -l -E '^[0-9a-f-]{36}$' "$tmp"/*.out 2>/dev/null | wc -l | tr -d ' ')
bad=$(( N - ok ))
ballots=$($PSQL -q -t -A -d "$DB" -c "select count(*) from public.ballots where election_id='$E'")
tokens=$($PSQL -q -t -A -d "$DB" -c "select count(*) from public.voting_tokens where token_hash='$TOKHASH'")
echo "successes=$ok rejected=$bad ballots=$ballots tokens_left=$tokens"
if [ "$ok" = "1" ] && [ "$ballots" = "1" ] && [ "$tokens" = "0" ]; then echo "CONCURRENCY_PASS"; else echo "CONCURRENCY_FAIL"; exit 1; fi
rm -rf "$tmp"
