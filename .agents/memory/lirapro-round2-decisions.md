---
name: LiraPro Round 2 UI decisions
description: Architectural decisions, patterns, and gotchas from the large Round 2 UI/UX improvement batch on syr-syp and api-server.
---

## Video preload pattern
**Rule:** LoadingSplash now owns video preloading — it calls `/api/settings/intro-video`, `/api/settings/persistent-video`, `/api/settings/intro-image` during the splash, preloads blobs in `<video>` elements, then passes `{ onceUrl, persistentUrl, introImageUrl, introImageDuration }` to `onDone`. VideoIntroSplash accepts `preloadedUrl` prop to skip its own fetch.
**Why:** Eliminates buffering after splash. The loading phase is dead time; use it for preloading.
**How to apply:** Always pass preloaded URLs through LoadingSplash → App.tsx HomeRedirect → VideoIntroSplash chain.

## QR code force-recreate on color change
**Rule:** Never call `qrRef.current.update(opts)` for QR code updates — always destroy and recreate the QRCodeStyling instance (clear container innerHTML first). `update()` doesn't reliably update the embedded logo image.
**Why:** qr-code-styling's `update()` method has a known bug where the image option doesn't refresh properly.
**How to apply:** In StyledQrCode in vendor-dashboard.tsx, always `containerRef.current.innerHTML = ''` then `new QRCodeStyling(opts)`.

## Business name font detection
**Rule:** Business names containing Arabic chars (`/[\u0600-\u06FF]/`) use `Cairo` font (weight 900); Latin names use `Orbitron` font.
**Why:** Orbitron doesn't render Arabic glyphs — names appear as boxes.
**How to apply:** Use `hasArabicChars(text)` helper in vendor-dashboard.tsx.

## Removed categories
**Rule:** `metals`, `local_market`, `crypto` were removed from ALL category maps across the app (admin.tsx VENDOR_CATEGORIES_AR + APP_CATEGORIES, vendor-dashboard.tsx CATEGORIES, home.tsx CAT_CONF + CategoryIcon switch). The `isCrypto`/`isConstruction` flags still exist in vendor-dashboard.tsx for existing vendors but the categories are no longer selectable.
**Why:** User requested removal.

## Activity logs backend
**Rule:** Admin activity logs are stored in `artifacts/api-server/data/activity_logs.json` (max 500 entries). Routes: `GET /api/admin/activity-logs?limit=N`, `POST /api/admin/activity-logs`. Frontend query key: `['admin-activity-logs', token]`. The analytics "Live Activity Feed" merges these logs with existing user/vendor events.
**Why:** Enables tracking all admin panel actions beyond user registrations.

## Broadcast direction field
**Rule:** The broadcast system now accepts and stores a `dir: 'rtl' | 'ltr'` field. The home.tsx ticker applies `direction: broadcast.dir ?? 'rtl'` to the scrolling text span.
**Why:** Some broadcasts may be in English/LTR.

## Push notification for custom vendor notifications
**Rule:** When admin sends a custom notification to a specific user via the vendor detail drawer, the frontend calls both `/api/notifications/user` (SSE) AND `/api/push/send-user` (push). The `/api/push/send-user` route is admin-token protected.
**Why:** Vendor notifications were SSE-only and missed when users had the app closed.

## Vendor prices expiry enrichment
**Rule:** `GET /api/admin/vendors/:vendorId/prices` now enriches each price with `expiresAt`, `isExpired`, `isStale`, `updateFrequency` computed from `updatedAt` + `updateFrequency` using the same `computeExpiry()` formula as vendor.ts.
**Why:** Admin price cards need countdown display identical to vendor dashboard.

## Support tab user search state location
**Rule:** `supportSearch` and `supportSearchFocus` states are declared at the top of `AdminPage` component (not in sub-components or IIFEs). They filter `users[]` by supabase ID, walletId, name, or email to open a conversation.
**Why:** React hooks cannot be called inside IIFEs or conditionals — they must be at component top level.

## Deletion tab processed bulk select
**Rule:** Both pending AND processed (handled/rejected) deletion requests now have independent select-all + bulk delete toolbar. The same `selectedDeletionReqs` Set is used for both; the processed toolbar filters to only delete IDs that are in the processed list.
**Why:** Admin requested identical bulk-select UX for processed requests as for pending ones.
