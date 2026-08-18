---
name: LiraPro Round 5 UI changes
description: Key decisions from Round 5 implementation batch — VendorLogoCenter SVG overlay on QR, SocialIconsGrid reactive isDark, price card arrows/unit-blue/time/notes, currencies expand 5+10, staleTime 0, scroll jank fix, pink share/map/profile buttons.
---

## VendorLogoCenter SVG Overlay on QR
- Component at `src/components/vendor-logo-center.tsx`
- Uses `image_(5)` SVG paths (9 paths, viewBox 2048×2048) — all paths use `fill={color}` prop
- Has circular `<clipPath>` applied to the entire `<g>` so corners are clipped
- Default color `#003C32`, size prop 36

## SocialIconsGrid reactive isDark
- `business-profile.tsx` — SocialIconsGrid uses `isDark` from document class

## Price card arrows/unit/time/notes (vendor-public.tsx)
- Time text moved below item name (not in bottom row) — uses `style={{ color: 'var(--pc-text-muted)' }}` for theme-safe coloring
- Notes also use `style={{ color: 'var(--pc-text-muted)' }}`
- Buy/sell: green ▼ شراء (ChevronDown green), red ▲ بيع (ChevronUp red)
- Unit text blue: `text-blue-500 dark:text-blue-400`
- Price cards use plain `<button>` with `active:scale-[0.985] transition-transform` (no motion.button)

## Scroll jank fix (home.tsx LocalMarketSection)
- Blinking status dots: replaced `motion.span animate={{ opacity }}` with `<span className="animate-pulse">` (CSS-based, no JS animation on scroll)
- Entrance animation: `motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: idx * 0.04 }}` wrapping each card
- The button inside uses CSS `active:scale` only

## Global currencies expand (home.tsx)
- State: `globalExtraCount` (starts 0) replaces old `globalShowCount`
- Fixed currencies: USD (big), SAR (small), AED (small) — always shown even without rates
- "عرض المزيد" shows after fixed currencies (if extras exist)
- Each press: `+10` from `extraCurrencies` (EUR, TRY, GBP...) — shown even without rates (displays "—")
- Button reappears after each batch until all shown

## staleTime → 0
Applied in vendor-public and home queries.
