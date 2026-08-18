#!/bin/bash
set -e
pnpm install --frozen-lockfile
# NOTE: intentionally NOT running `drizzle-kit push` here.
# The live Supabase DB has substantial pre-existing drift from the Drizzle
# schema files (dropped columns, RLS policy differences, type changes) that
# predates this project's use of drizzle-kit. A non-interactive `push --force`
# against it is destructive (drops real columns/RLS policies) and unrelated
# schema/table changes should never be auto-applied on merge.
# Apply any required schema changes manually and deliberately via targeted
# SQL (see lib/db/drizzle/*.sql for reference), not via blind `push --force`.
