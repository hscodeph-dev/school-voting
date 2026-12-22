#!/usr/bin/env bash
# DISPOSABLE DATABASE ONLY (leaves fictional rows behind). Usage: phase10_concurrency_test.sh <dbname>
set -euo pipefail
db=$1; E=31000000-0000-0000-0000-0000000000c9; P=41000000-0000-0000-0000-0000000000c9; C=51000000-0000-0000-0000-0000000000c9
q(){ psql -qtA -v ON_ERROR_STOP=1 -d "$db" "$@"; }
q <<SQL
set session_replication_role = replica;
insert into public.schools(id,name) values ('10000000-0000-0000-0000-0000000000c9','Concurrency School');
insert into public.elections(id,school_id,title,status,results_visibility) values ('$E','10000000-0000-0000-0000-0000000000c9','CC','ongoing','public');
insert into public.election_positions(id,election_id,title) values ('$P','$E','President');
insert into public.candidates(id,election_id,candidate_number,full_name,approval_status) values ('$C','$E',1,'C','approved');
insert into public.candidate_positions values ('$E','$C','$P');
insert into public.result_publication_settings(election_id,publish_candidate_totals) values ('$E',true);
SQL
sel="[{\"position_id\":\"$P\",\"candidate_ids\":[\"$C\"]}]"
vote(){ q -c "select public.phase9_submit_ballot('$E', sha256('$1'::bytea), '$sel')" >/dev/null 2>&1 || true; }
count(){ q -c "select count(*) from public.ballots where election_id='$E'"; }
for i in $(seq 50); do vote same & done; wait
[ "$(count)" = 1 ] && echo "PASS 50 concurrent uses of one token: 1 ballot" || { echo FAIL; exit 1; }
for i in $(seq 49); do vote "v$i" & q -c "select public.phase10_publish('$E')" >/dev/null & done; wait
q -c "select public.phase10_publish('$E')" >/dev/null
ok=$(q -c "select p.ballots >= 20 and p.ballots = (select sum(vote_count) from public.result_aggregate_snapshots where election_id='$E') from public.result_publications p where election_id='$E'")
[ "$(count)" = 50 ] && [ "$ok" = t ] && echo "PASS 49 votes racing publication: snapshot reconciles" || { echo FAIL; exit 1; }
