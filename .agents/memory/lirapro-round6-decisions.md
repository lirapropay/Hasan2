---
name: LiraPro Round 6 UI changes (Batch 3+4)
description: Key decisions from Batch 3+4 — logo swap, robot eye animation, countdown sizes, views card modal, price card buttons, edit button card style, vendor-public phone/time/notes/back fixes, currencies fixed-3+extras restructure, Batch 4 text-color/arrow/sidebar/popup fixes.
---

## VendorLogoCenter — New SVG (image_(5))
- Replaced old SVG with 9 paths from `image_(5)_1784589379686.svg`, viewBox 2048×2048
- All paths use `fill={color}` prop. Has `<clipPath>` with circle for circular clip.
- Component API unchanged: `color` (default `#003C32`) + `size` (default 36)

## EmptyRobotIcon Eye Animation (vendor-dashboard.tsx)
- Added intermediate blink steps: eyeH 14 → 9 → 4 → 1 → 4 → 9 → 14 for smooth slow blink
- Blink types: fast (70ms), slow (gradual), half (drowsy, eyeH=6 for 220ms)
- Double-blink: two fast blinks with 90ms gap
- Random gaze from 10 preset positions before each blink cycle
- Random idle pause 2200–6700ms between cycles

## PriceCountdownRow sizes
- Clock: `w-3 h-3` → `w-3.5 h-3.5`
- Label text: `text-[9px]` → `text-[10px]`
- Countdown numbers: `text-[10px]` → `text-[11px]`
- Chevron toggles: `w-3 h-3` → `w-3.5 h-3.5`

## Views Card Modal (vendor-dashboard.tsx)
- `showViewsModal` state added
- Stats array item has `isViews: true` flag — rendered with border always, ChevronLeft always, opens modal not price filter
- Modal: bottom sheet, Eye icon + "إجمالي المشاهدات" + "هذه الخاصية قيد التطوير" + amber "قريباً" badge

## Price Cards in Dashboard
- Refresh button: larger (`px-3 py-1.5`, `w-4 h-4` icon, `text-xs` text), card-styled with `bg-primary/10 border border-primary/30 rounded-xl`
- Trash button: `w-[18px] h-[18px]`, `rounded-xl`
- Removed Eye icon + views count from the views/notes row

## Business Profile Edit Button (business-profile.tsx)
- Edit button: `px-3 py-1.5 rounded-xl border border-primary/30 text-primary bg-primary/8` — larger card-style
- Cancel button (editing): `px-3 py-1.5 rounded-xl border border-red-200 text-red-500 bg-red-50`
- Save button (editing): `px-3 py-1.5 rounded-xl border border-green-200 text-green-600 bg-green-50`
- Phone row: added `ChevronRight` (`w-3.5 h-3.5 text-primary/50`) after phone number (inside flex wrapper)
- Added `ChevronRight` to imports

## Vendor-Public Fixes
- Back button: `p-2` (was p-1.5), `w-6 h-6` ChevronLeft (was w-5 h-5)
- Phone row: `<ChevronRight> <Phone> <span dir=ltr flex-1>` order — arrow appears on far right in RTL
- Price cards: time moved BELOW item name (in its own flex column, not bottom row), uses `style={{ color: 'var(--pc-text-muted)' }}`
- Notes: `style={{ color: 'var(--pc-text-muted)' }}` — always readable on dark card background
- Cards use plain `<button active:scale>` (removed motion.button with whileTap)

## Home.tsx Scroll Jank + Currencies
- Blinking dots: `motion.span animate={{ opacity }}` → `<span className="animate-pulse">` (GPU CSS)
- Entrance animation: `motion.div initial/animate` wrapper on each local price card
- Currencies: `globalExtraCount` state (0) + FIXED_CODES=['USD','EUR','TRY','GBP','SAR','AED'] always shown (6); extras sorted with Arabic countries first (ARABIC_CURRENCY_CODES = ['KWD','QAR','BHD','OMR','JOD','EGP','IQD','LBP','DZD','MAD','TND'])

## Batch 4 — Text/Arrow/Sidebar Fixes
- home.tsx: "استكشف الخدمات..." subtitle → `text-sm font-semibold text-neutral-900 dark:text-white/90`
- home.tsx: CatFilterRow construction chip text+icon both theme-aware: `c.id === 'construction' ? (resolvedTheme === 'dark' ? '#e5e7eb' : '#292524') : CAT_CONF[c.id]?.color`
- home.tsx + gold-detail.tsx: gold big card arrows more outward → buy `pl-5 pr-0`, sell `pr-5 pl-0`
- home.tsx: gold small cards arrows → buy `pl-2.5 pr-0`, sell `pr-2.5 pl-0`
- home.tsx: all "متوسط السعر" labels (big USD card + small gold cards) → `var(--pc-text)` (was muted)
- home.tsx: gold small cards "سعر الغرام" → `font-semibold` + `var(--pc-text)` (was muted)
- home.tsx: gold small cards "عرض بالدولار" button text → `#ffffff` (was rgba 0.85)
- App.tsx: hamburger button `w-8 h-8` → `w-10 h-10`, icon `w-4 h-4` → `w-5 h-5`
- App.tsx: sheet width `w-72` → `w-80`; all NavItem + sidebar items `px-4 py-2.5` → `px-5 py-3`
- home.tsx VendorPopup: share button → `text-pink-500`; phone → added `ChevronRight`; city/address → `text-neutral-900 dark:text-white`; "عرض الملف الشخصي" → `bg-primary/10 text-primary border border-primary/20`
