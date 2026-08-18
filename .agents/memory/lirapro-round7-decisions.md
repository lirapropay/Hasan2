---
name: LiraPro Round 7 fixes
description: Animation performance, badge glow, admin vendor-detail page overhaul, showGlow prop implemented.
---

## Animation performance for full-screen slide pages
Spring animations (`type: 'spring', damping: 28`) on full-screen `motion.div fixed inset-0` caused perceived lag on mobile.
**Fix:** Change all 5 vendor-detail sub-pages to `type: 'tween', duration: 0.22, ease: [0.25, 0.46, 0.45, 0.94]` + `style={{ willChange: 'transform' }}`.
**Why:** Spring physics calculations block the main thread on entry; CSS-style tween with GPU compositing is much smoother.
**How to apply:** Any full-screen slide-in page should use tween, not spring.

## Button tap delay fix
Buttons inside full-screen pages had extra tap delay. Adding `style={{ touchAction: 'manipulation' }}` to action buttons removes the 300ms delay on mobile WebKit.

## showGlow prop now implemented in golden-badge.tsx
All badge components (GoldenBadge, AdminBadge, RainbowBadge) had `showGlow: _sg` — the prop was ignored.
**Fix:** Changed to `showGlow = true` (default) and wrapped `<FireEmbers />` in `{showGlow && ...}`.
- BlueBadge: `showGlow = false` default (no fire by default), but shows blue FireEmbers when `showGlow=true`.
- VendorBadge: added `showGlow` prop, passes through to whichever badge it renders.
**Why:** Required for "ترقية علامة التوثيق" toggle feature.

## Badge glow upgrade toggle (vendorBadgeGlow state)
New state `vendorBadgeGlow` (boolean, default true) controls whether fire embers show on badges in admin vendor-detail.
- Stored in `localStorage` as `syp-badge-glow-${vendorDetail.id}` (per-vendor).
- Loaded via `useEffect` whenever `vendorDetail.id` changes.
- Affects all badge displays in the admin vendor-detail page (name area, badge type selector, badge toggle card icon).

## toggleVerifiedVendor now syncs vendorBadgeType and profile cache
Previously `toggleVerifiedVendor` updated `isGolden` but did NOT update `vendorBadgeType`, causing the badge next to the vendor name to not update.
**Fix:**
- When turning ON: if badgeType was 'none', set to 'gold'; else keep existing type.
- When turning OFF: if badgeType was 'gold' or 'none', set to 'none'; else keep existing type.
- Calls `setVendorBadgeType(newBadgeType)` on success.
- Invalidates `['profile']` and `['vendor-profile']` queries on success so profile page reflects the change.
**Why:** `VendorBadge` in the name area uses `vendorBadgeType` (not `isGolden`), so both must be in sync.

## VendorBadge in vendor name area now passes isGolden + showGlow
Line: `<VendorBadge badgeType={vendorBadgeType} isGolden={vendorDetail.isGolden} size={18} showGlow={vendorBadgeGlow} />`
**Why:** Without `isGolden`, the badge wouldn't show after toggling if badgeType was 'none'.

## Trust edit card removed from vendor detail
The collapsible "تعديل نسبة الموثوقية" card (that appeared above the vendor activity sparkline) was deleted.
Trust score editing is now only accessible via the dedicated full-screen Trust Page (شريط الموثوقية button).

## Badge type selector: text labels removed
The label span (`مستخدم`, `تاجر`, `فريق الدعم`, `الإدارة`) was removed from badge selector buttons. Buttons now show only the badge icon, in a 48×48 square.

## Followers buttons layout: inline with user row
Old layout had action buttons (عرض، إزالة، حظر) in a separate row ABOVE the user info.
New layout merges them inline: `[avatar] [name+date] [عرض] [إزالة] [حظر]` all on one row.

## Round B: Admin vendor-detail page overhaul (from prior session)
All 10 items implemented:
1. Mini stats strip with border-white/25, bold text, ChevronLeft
2. Prices page: full-screen slide, 3-col grid (avg/buy/sell), vendor-dashboard card style
3. Trust page: full-screen, pre-opened slider, save button
4. Followers page: full-screen via AdminVendorFollowersCount with hideButton/externalOpen
5. Badge toggle: confirmation dialog before action
6. Gold stars in ratings (text-amber-400)
7. Ratings page: full-screen, comment text, gold stars, manual form
8. Reports page: full-screen, DB + manual reports
9. Ratings/Reports buttons open pages directly
10. AdminVendorFollowersCount: controlled mode + full-screen, redesigned cards

## Key animation patterns
- Full-screen pages: `type: 'tween', duration: 0.22, ease: [0.25, 0.46, 0.45, 0.94]` + `willChange: 'transform'`
- Confirm dialogs: `type: 'spring', stiffness: 320, damping: 28` (these are small modal cards, not full-screen)
- Toggle knobs: `type: 'spring', stiffness: 500, damping: 30` (fast snappy feedback)
