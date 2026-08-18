# Memory Index

- [Importing an artifact from an external repo](importing-artifact-from-repo.md) — avoid duplicate registration; rsync isn't installed, use cp -r; git history is a safety net for risky file moves.
- [LiraPro Round 2 UI changes](lirapro-round2-decisions.md) — key decisions from the Round 2 implementation batch.
- [LiraPro Round 3 UI changes](lirapro-round3-decisions.md) — social links, voice recording, vendor search, QR logo, following page sort.
- [LiraPro Round 4 UI changes](lirapro-round4-decisions.md) — social QR, dark mode fix, logo swap, vendorId filtering in market-price-detail, global currencies expand.
- [LiraPro Round 5 UI changes](lirapro-round5-decisions.md) — VendorLogoCenter SVG overlay on QR, SocialIconsGrid reactive isDark, price card arrows/unit-blue/time/notes, currencies expand 5+10, staleTime 0, scroll jank fix, pink share/map/profile buttons.
- [LiraPro Round 6 UI changes](lirapro-round6-decisions.md) — Batch 3: new logo SVG, robot eye animation, countdown sizes, views modal, price card buttons, edit button card style, vendor-public phone/time/notes/back fixes, currencies fixed-3+extras restructure.
- [LiraPro Round 7 fixes](lirapro-round7-decisions.md) — CSS animation replaces Framer Motion for scroll-safe cards; sessionStorage→localStorage+TTL fixes tab-restore reload; refetchOnWindowFocus disabled globally.
- [LiraPro user execution preference](lirapro-user-exec-pref.md) — user requires precise requirement understanding before implementing; re-read and confirm intent, never guess placement or color semantics.
- [LiraPro Round 8 fixes](lirapro-round8-decisions.md) — admin prices field names (itemName/categoryId/buyPrice/sellPrice), profile badge vendor query, isGolden showGlow, vendor edit block.
- [LiraPro Round 9 root causes](lirapro-round9-decisions.md) — badge 401 (missing Bearer token), toggle/delete silent fail (Drizzle Number() vs Supabase string ID mismatch).
- [LiraPro Round 10 UI changes](lirapro-round10-decisions.md) — complete-profile standalone page, ProfileCompletionGuard, email TLD regex fix, welcome layout stability.
- [LiraPro profile data source](lirapro-profile-data-source.md) — real name/photo/verification live in Supabase `profiles` table, not Drizzle `users` table; `profile.ts` route is dead code.
- [LiraPro drizzle-kit push is unsafe](lirapro-drizzle-push-unsafe.md) — never run `drizzle-kit push` (even `--force`) in post-merge/CI; live DB has destructive drift vs schema.ts.
- [Node 20 + supabase-js needs ws transport](lirapro-node20-supabase-ws.md) — createClient crashes at import on Node 20 unless `realtime.transport: ws` is passed; use the central supabase-admin client only.
- [LiraPro Supabase schema setup](lirapro-supabase-schema-setup.md) — custom tables (profiles, bans, vendors, etc.) are not in Drizzle; must be applied via scripts/apply-supabase-schema.js on fresh Supabase project.
- [LiraPro Round 11 fixes](lirapro-round11-decisions.md) — logo PUT fix, toast top+slide+color, blur 0.12s, avg removed from card, splash redesign, VerifiedBadge in support.
