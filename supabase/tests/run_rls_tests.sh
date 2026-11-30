#!/usr/bin/env bash
# Runs the migrations + seed on a throwaway local PostgreSQL database and checks the
# main access rules. Usage: PGHOST=/tmp PGUSER=postgres ./supabase/tests/run_rls_tests.sh
set -euo pipefail
cd "$(dirname "$0")/.."
DB=grow_record_test
P="psql -v ON_ERROR_STOP=1 -q"
$P -c "drop database if exists $DB" -c "create database $DB"
for f in tests/auth_stub.sql migrations/*.sql seed.sql; do $P -d $DB -f "$f"; done
$P -d $DB -c "insert into auth.users(email) values ('superadmin@example.com'),('lpt.admin@example.com'),('lpt.therapist@example.com'),('sureable.teacher@example.com'),('sur.admin@example.com')" -f demo_users.sql \
  -c "update profiles set role='org_admin', organisation_id='11111111-0000-0000-0000-000000000002' where email='sur.admin@example.com'"

set +eo pipefail
Q="psql -qtA -d $DB"
as() { local uid; uid=$($Q -c "select id from auth.users where email='$1'"); $Q -c "set role authenticated; set request.jwt.claim.sub='$uid'; $2" 2>&1 | tr '\n' ' '; }
fail=0
expect() { local got; got=$(as "$2" "$3"); if [[ "$got" == *"$4"* ]]; then echo "PASS  $1"; else echo "FAIL  $1 (got: $got)"; fail=1; fi; }

expect "therapist sees only assigned children" lpt.therapist@example.com "select count(*) from children" "2"
expect "SUREABLE teacher cannot see LPT children" sureable.teacher@example.com "select count(*) from children where organisation_id='11111111-0000-0000-0000-000000000001'" "0"
expect "LPT admin sees only LPT children" lpt.admin@example.com "select count(*) from children" "3"
expect "super admin sees all" superadmin@example.com "select count(*) from children" "5"
expect "therapist cannot register child" lpt.therapist@example.com "insert into children(full_name,date_of_birth,gender,guardian_name,organisation_id,branch_id) values('X','2020-01-01','male','P','11111111-0000-0000-0000-000000000001','22222222-0000-0000-0000-000000000001')" "row-level security"
expect "LPT admin cannot register SUREABLE child" lpt.admin@example.com "insert into children(full_name,date_of_birth,gender,guardian_name,organisation_id,branch_id) values('X','2020-01-01','male','P','11111111-0000-0000-0000-000000000002','22222222-0000-0000-0000-000000000003')" "row-level security"
expect "child code generated" lpt.admin@example.com "insert into children(full_name,date_of_birth,gender,guardian_name,organisation_id,branch_id) values('Demo T','2020-01-01','male','P','11111111-0000-0000-0000-000000000001','22222222-0000-0000-0000-000000000001') returning child_code" "LPT-0000"
expect "therapist cannot escalate role" lpt.therapist@example.com "update profiles set role='super_admin' where id=auth.uid()" "Not allowed"
expect "org admin cannot create super admin" lpt.admin@example.com "update profiles set role='super_admin' where email='lpt.therapist@example.com'" "Not allowed"
expect "finalised note is locked" lpt.admin@example.com "update clinical_notes set plan='x' where status='final'" "cannot be edited"
expect "finalised assessment cannot be deleted" lpt.admin@example.com "delete from assessments; select count(*) from assessments where status='final'" "3"
expect "SUREABLE admin blocked before grant" sur.admin@example.com "select count(*) from children where id='44444444-0000-0000-0000-000000000001'" "0"
as lpt.admin@example.com "insert into child_access_grants(child_id,organisation_id,reason) values('44444444-0000-0000-0000-000000000001','11111111-0000-0000-0000-000000000002','test')" >/dev/null
expect "SUREABLE admin allowed after explicit grant" sur.admin@example.com "select count(*) from children where id='44444444-0000-0000-0000-000000000001'" "1"
expect "therapist cannot read audit log" lpt.therapist@example.com "select count(*) from audit_logs" "0"
expect "anon has no access" superadmin@example.com "reset role; set role anon; select count(*) from children" "permission denied"
expect "audit log records changes" superadmin@example.com "select (count(*) > 0)::text from audit_logs" "true"
exit $fail
