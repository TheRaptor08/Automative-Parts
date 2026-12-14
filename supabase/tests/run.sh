#!/bin/bash
# Runs the database tests against a throwaway local PostgreSQL 15+ database.
# Usage: PGHOST=localhost PGUSER=postgres ./supabase/tests/run.sh
set -e
cd "$(dirname "$0")"
DB=inventory_test
psql -q -c "drop database if exists $DB" -c "create database $DB" >/dev/null
psql -q -v ON_ERROR_STOP=1 -d $DB -f supabase_stub.sql
psql -q -v ON_ERROR_STOP=1 -d $DB -f ../migrations/20261214000000_inventory.sql
psql -q -d $DB -f inventory_test.sql 2>&1 | grep -v '^t$' | grep -v '^0000' | grep -v '^$'
