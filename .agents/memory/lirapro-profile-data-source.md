---
name: LiraPro profile data source of truth
description: Where user profile fields (name, photo, verification) actually live, to avoid re-introducing the "شown مستخدم instead of real name" bug.
---

User profile data (firstName, lastName, avatar, is_verified, profile_completed) is
read/written by `artifacts/api-server/src/routes/supabase-profile.ts` against the
Supabase `profiles` table (snake_case columns: first_name, last_name, avatar_url,
is_verified, profile_completed).

`artifacts/api-server/src/routes/profile.ts` (Drizzle-based, reads/writes the `users`
table) is **not mounted** in `routes/index.ts` — it is dead code. The Drizzle `users`
table is never populated with name data by the live app.

**Why:** a fix for "follower name shows 'مستخدم' instead of real name" initially (and
incorrectly) queried the Drizzle `users` table, which is always null for these fields.
The real bug was querying the wrong table; profile data was actually saved correctly in
`profiles` all along.

**How to apply:** any new feature needing a user's display name, avatar, or verification
status must query the Supabase `profiles` table directly (or an endpoint backed by it),
never the Drizzle `users`/`usersTable`.
