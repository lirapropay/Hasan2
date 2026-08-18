---
name: LiraPro Round 4 UI changes
description: Key decisions and non-obvious patterns from Round 4 implementation batch.
---

## Social QR (vendor-dashboard.tsx)
- `StyledQrCode` now renders overlay `VendorLogoCenter` component instead of using qr-code-styling `image` option — avoids CORS/SVG-embedding complexity.
- `VendorLogoCenter` is at `src/components/vendor-logo-center.tsx` — 206 colored paths extracted from `image_(4)` SVG (86KB), filtered by removing white `rgb(255,255,255)` fills.
- Logo color uses `getLogoColor(color)` → passed as `fill` prop to the SVG component.
- Overlay size: `Math.round(size * 0.24)`, circular clip via `boxShadow: '0 0 0 3px #ffffff'` + `borderRadius: '50%'`.
- Error correction level stays `H` to handle the logo occlusion.

## Dark Mode Fix (business-profile.tsx)
- `isDark` was computed once inside an IIFE — now uses a `SocialIconsGrid` sub-component with `useState + useEffect + MutationObserver` (same pattern as vendor-public.tsx).

## Logo Swap / vendorId Filtering (from previous rounds)
- `buildLpLogoDataUri` still exists but is unused by StyledQrCode; kept for backward compat.

## Global currencies expand (home.tsx)
- State changed from `showAllGlobal: boolean` → `globalShowCount: number` (starts at 5, +10 per press).
- Pre-filter currencies before slicing: `CURRENCIES.filter(c => !!getCurrencyRateSYP(c.code)).slice(0, globalShowCount)`.
- This avoids the "empty slots" bug where a mid-list currency with no rate returns null and visual count < 5.

## staleTime reductions (data freshness)
- vendor-public.tsx vendor query: 60_000 → 0 + `refetchOnMount: 'always'`
- home.tsx market prices: 30_000 → 0

## Price cards — vendor-public.tsx
- Green ▼ (ChevronDown) circle before "شراء" label; red ▲ (ChevronUp) circle before "بيع" label.
- Unit text: `text-xs font-bold text-blue-500 dark:text-blue-400`
- Time text: `text-xs font-semibold text-foreground/60` (was `text-[10px] text-muted-foreground`)
- Notes shown below time.
- ChevronRight on card right edge as clickability affordance.
