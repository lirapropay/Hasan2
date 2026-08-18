---
name: LiraPro Supabase schema setup
description: The Supabase database requires custom tables that must be created manually — they are not in Drizzle migrations.
---

# LiraPro Supabase Custom Schema

## The rule
When connecting a fresh Supabase project, the custom tables (profiles, bans, vendors, app_settings, vendor_followers, vendor_follower_actions, vendor_ratings, vendor_prices) do NOT exist by default. They must be created manually by running `scripts/apply-supabase-schema.js`.

**Why:** Drizzle manages its own tables (users, price_alerts, user_sessions, etc.) via `lib/db/drizzle/` migrations. Supabase-specific tables are NOT in Drizzle — they're accessed only via the Supabase admin JS client (PostgREST). So `drizzle-kit migrate` never creates them.

**How to apply:**
```bash
cd lib/db && node --input-type=module < /path/to/scripts/apply-supabase-schema.js
```
Or copy the inline script from the apply script.

## Tables created in Supabase (not Drizzle)
- `public.profiles` — user profiles; FK to auth.users(id); trigger auto-inserts on new auth user
- `public.bans` — user bans/restrictions/soft-deletes
- `public.app_settings` — key-value store (auto notification templates etc.)
- `public.vendors` — vendor/business profiles; FK user_id → profiles.id
- `public.vendor_prices` — vendor price listings; FK vendor_id → vendors.id
- `public.vendor_followers` — follow relationships; UNIQUE(vendor_id, follower_user_id)
- `public.vendor_follower_actions` — block/mute actions; UNIQUE(vendor_id, follower_user_id, action)
- `public.vendor_ratings` — user ratings; UNIQUE(vendor_id, user_id)

## Key trigger
`handle_new_user()` on auth.users INSERT → auto-inserts into profiles. Without this, new sign-ups don't get a profile row and /api/profile returns 500.

## Supabase admin client silently handles missing tables
The JS client `.from('profiles').select(...)` returns `{ data: null, error: {...} }` for missing tables — NOT an exception. Code that does `const allProfiles = profiles ?? []` silently passes, giving false impression things work when they don't.

## How to run the migration
```bash
pnpm --filter @workspace/db run setup-supabase
```
This runs `lib/db/supabase-schema.ts` via `tsx`. The script lives in `@workspace/db` because that package declares `pg` as a dependency. Do NOT run the script from the workspace root where `pg` is not available.

## Drizzle-kit migrate may time out on Supabase
`drizzle-kit migrate` sometimes hangs in this environment (network timeout against Supabase). The API server starts fine regardless if migrations were already applied. Check via direct pg query instead.

## Security: no client UPDATE policy on profiles
The `profiles` table has NO client-side UPDATE policy. All profile mutations (first_name, avatar, etc.) go through the service-role API server which bypasses RLS. This prevents users from directly updating `role`, `account_type`, or `is_verified` via the Supabase JS client.
