---
name: LiraPro Round 9 — Root causes of badge + toggle/delete failures
description: Why badge didn't show in profile, why admin toggle/delete didn't persist, and the supabaseAdmin vs Drizzle ID type mismatch.
---

## Badge not showing in profile.tsx
**Root cause**: `requireSupabaseAuth` middleware requires `Authorization: Bearer <token>` in the request header. The `useQuery` for `['vendor-profile', user?.id]` was sending only `credentials: 'include'`, which sends cookies but NOT the Bearer token. Result: every request from profile.tsx to `/api/vendor/profile` returned 401 → `vendorProfileData` always null → badge never rendered.

**Fix**: Call `getToken()` from `useAuth()` (already imported in profile.tsx) and include `headers: { Authorization: 'Bearer ${tok}' }` in the fetch. This is the same pattern used in vendor-dashboard.tsx's `authFetch` helper.

**Why**: `requireSupabaseAuth` was written for stateless JWT auth. The profile page was not sending the JWT, only browser cookies (which Supabase doesn't use for this auth method).

## Admin PATCH/DELETE not persisting (prices staying visible everywhere)
**Root cause**: ID type mismatch between Drizzle and Supabase.
- Prices are **created** via `supabaseAdmin.from("vendor_prices").insert()` — Supabase generates the `id` value.
- Admin GET prices was using **Drizzle** (`db.select().from(vendorPricesTable)`) — schema declares `id: serial("id")` (integer).
- Admin PATCH/DELETE converted the ID with `Number(req.params.id)` — if Supabase uses UUID for `id`, `Number("uuid-string")` = NaN → WHERE clause matches no rows → silent no-op.
- The UI used `queryClient.setQueryData(...)` AFTER the failed fetch, so the admin UI showed the toggle as successful, masking the failure.

**Fix**: Changed admin GET, PATCH, DELETE in `admin-vendors.ts` to all use `supabaseAdmin` directly with string IDs (no `Number()` conversion). This ensures the `id` type is consistent with what Supabase actually stored.

**How to apply**: Any admin operation on Supabase-created rows (vendor_prices, vendors, etc.) should use `supabaseAdmin` with string IDs, not Drizzle with `Number()`. Drizzle is reliable for rows Drizzle itself inserted (rate-overrides, push-subscriptions, etc.).

## General rule: Drizzle vs supabaseAdmin for vendor_prices
- **Read via Drizzle**: was working (integer serial IDs matched), but only if Drizzle migrations were actually run.
- **Write via supabaseAdmin**: guaranteed consistent because Supabase created the rows.
- **Safe approach**: Always use `supabaseAdmin` for tables created/managed via Supabase dashboard or migrations not run via Drizzle. Use Drizzle only for tables in the `lib/db` schema that were explicitly migrated.
