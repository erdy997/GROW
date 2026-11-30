#!/usr/bin/env bash
# Regenerates supabase/setup_all.sql from the migrations + seed.
set -euo pipefail
cd "$(dirname "$0")/.."
{
  echo "-- GROW RECORD: ONE-STEP SETUP. Paste this whole file into Supabase > SQL Editor and click Run."
  echo "-- Safe to run again: it first removes earlier GROW RECORD tables (this deletes their records; sign-in accounts are kept)."
  echo "-- It creates the tables, security rules, open-access sign-up and fictional demo data."
  cat supabase/reset.sql
  for f in supabase/migrations/*.sql supabase/seed.sql; do echo; echo "-- ===== $f ====="; cat "$f"; done
  echo
  echo "-- Link any existing accounts to the main organisation"
  echo "update public.profiles set organisation_id = (select id from public.organisations order by (code = 'LPT') desc, created_at limit 1) where organisation_id is null;"
} > supabase/setup_all.sql
