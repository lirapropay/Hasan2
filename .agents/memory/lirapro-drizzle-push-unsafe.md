---
name: LiraPro drizzle-kit push is unsafe on the live Supabase DB
description: Why `drizzle-kit push` must never run non-interactively (e.g. in post-merge) against this project's database, and what to do instead.
---

The live Supabase DB (used via `SUPABASE_DATABASE_URL`) has substantial pre-existing
drift from the Drizzle schema files in `lib/db/src/schema/*.ts` — dropped columns,
different RLS policies, different column types/defaults. This drift predates any
single task and is not something to "fix" by force-pushing the Drizzle schema.

Running `drizzle-kit push --force` against it attempts destructive changes (dropping
real columns, dropping RLS policies, changing column types) and can also fail outright
(e.g. "cannot alter type of a column used in a policy definition") since Postgres
won't let you retype a column referenced by an active RLS policy.

Separately, `drizzle-kit push` (with or without `--force`) still renders an interactive
Ink prompt for "add unique constraint / truncate table?" whenever a table already has
rows — `--force` does not suppress this specific prompt, and it crashes immediately in
non-TTY contexts (post-merge scripts, CI) with "Interactive prompts require a TTY".

**Why:** discovered when the post-merge script ran `drizzle-kit push` after a column
rename migration and timed out on the TTY prompt; forcing it through further surfaced
dozens of unrelated destructive diffs already latent between schema.ts and the live DB.

**How to apply:**
- Never put `drizzle-kit push` (plain or `--force`) in `scripts/post-merge.sh` or any
  other automated/non-interactive flow for this project.
- Apply schema changes to the live DB manually via targeted, hand-written SQL
  (`ALTER TABLE ... RENAME COLUMN/CONSTRAINT`, etc.) — see `lib/db/drizzle/*.sql` for
  the pattern used for the clerk_id → supabase_id rename.
- If a Drizzle-expected constraint name doesn't match what's live (e.g. schema expects
  `foo_bar_unique` but DB has `foo_bar_key`), rename the constraint directly rather than
  trying to get `push` to reconcile it.
- `scripts/post-merge.sh` should only do safe, idempotent things like `pnpm install`.
