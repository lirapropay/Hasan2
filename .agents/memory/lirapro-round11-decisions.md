---
name: LiraPro Round 11 fixes
description: Six-fix batch — logo save, toast styling, modal blur speed, price card avg, splash redesign, support badges.
---

## Logo upload uses PUT not PATCH
**Rule:** `PUT /api/vendor/profile` is the only route; PATCH returns 404 causing silent logo loss.
**Why:** API server (vendor.ts) only defines `router.put(...)` for vendor profile.
**Applies to:** vendor-dashboard.tsx handleLogoUpload + handleLogoDelete — both changed to `method: 'PUT'`.

## Modal blur timing
**Rule:** Add `transition={{ duration: 0.12 }}` to outer AnimatePresence motion.div wrappers that contain a backdrop overlay.
**Why:** Default Framer Motion transition is 0.3s, so backdrop-blur-sm fades in slowly making blur appear delayed.
**Applied in:** vendor-public.tsx — price detail, rating, and report modals.

## Toast (Sonner) styling
- `position="top-center"` in Toaster component.
- Success classNames → `text-green-600 dark:text-green-400`; Error → red; Warning → amber; Info → blue.
- CSS slide-from-left animation added to index.css using `[data-sonner-toast][data-mounted="true"]`.

## Price card average
- Removed "متوسط" middle column from vendor-public.tsx price CARD (hasBoth block).
- Admin price card: `avgPrice` now returns `null` (not fallback to single price) when only one price exists — prevents showing a single price as "average".
- Price DETAIL modal average logic unchanged (shows only when both priceBuy AND priceSell exist — correct).

## LoadingSplash redesign
- Complete visual overhaul in `loading-splash.tsx`.
- Dark gradient background (no bg-background to avoid white flash in light mode).
- LiraPro brand name with gradient text (Orbitron), Arabic subtitle.
- SVG circular progress ring using strokeDashoffset animation.
- All preload/timer logic preserved unchanged.

## Support verification badges
- Replaced `BlueBadge` (user name row) and `ChatBadge` (admin avatar + admin name row) with `VerifiedBadge` from `@/pages/profile`.
- Removed unused `{ BlueBadge, ChatBadge }` import from golden-badge in support.tsx.
- VerifiedBadge: animated blue circle with gold-glow pulse — same badge used throughout the app.
