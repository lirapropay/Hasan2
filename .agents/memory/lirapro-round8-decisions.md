---
name: LiraPro Round 8 fixes
description: Admin prices DB field names mismatch, profile badge vendor query, isGolden showGlow, vendor edit block, filter tabs.
---

## Admin prices page — DB field name mismatch (critical)
`vendorPricesTable` Drizzle columns: `itemName`, `categoryId`, `buyPrice`, `sellPrice` (no `price` average, no `product`, no `category`, no `priceBuy`/`priceSell`).
The admin API does `...p` spread so response uses these exact names.
Old type/card used wrong names (`product`, `category`, `priceBuy`, `priceSell`) so all fields were undefined.
**Fix**: Update type to `{id,itemName,categoryId,buyPrice,sellPrice,...}`. Compute average as `(buyPrice+sellPrice)/2`. Use ADMIN_CATS lookup map for Arabic category name from categoryId.

## Profile page badge — root cause
`/api/profile` reads `usersTable` only — no `badge_type` column. `profileExt?.badgeType` is ALWAYS undefined.
**Fix**: Added `useQuery({ queryKey: ['vendor-profile', user?.id], ... })` in profile.tsx that fetches `/api/vendor/profile`. Use `vendorProfileData?.badge_type` and `vendorProfileData?.isGolden` for badge rendering. Admin invalidations of `['vendor-profile']` now reach this query.

## isGolden showGlow — fire embers everywhere
`VendorBadge` has a `showGlow` prop that controls fire embers. Default is false for most badge types.
**Fix**: Pass `showGlow={isGolden}` (or `showGlow={v.isGolden}`, `showGlow={vendorRecord.isGolden}`) in every VendorBadge render that has access to vendor data. Also `showGlow={golden}` in profile.tsx badge.

## Admin prices toggle — تعطيل/تفعيل
Renamed buttons: إخفاء→تعطيل (red), إظهار→تفعيل (green). Toggle now also invalidates `['vendor-dashboard']`, `['market-prices']`, `['market-price-detail']` so vendor sees the disabled state immediately.

## Vendor dashboard — blocked edit on disabled price
When `!p.isActive`, edit button replaced with red message "تم حظرك من تحديث هذا السعر". Trash/delete remains available.

## Admin prices filter tabs
Added `adminPriceStatusFilter` state + 4-tab bar (الكل/نشطة/تحديث/معطلة) with color-coded pills. Cards sorted: active (0) → stale (1) → disabled/expired (2).
