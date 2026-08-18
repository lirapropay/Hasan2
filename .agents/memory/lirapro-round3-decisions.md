---
name: LiraPro Round 3 UI changes
description: Key decisions from the Round 3 feature batch — social media links, voice recording, vendor search, QR logo size, following page sort/autocomplete.
---

## Social media links storage
- File-backed JSON store at `artifacts/api-server/data/vendor_social_links.json`, keyed by vendor `supabaseId`.
- New route file: `artifacts/api-server/src/routes/social-links.ts` — registered in `index.ts`.
- Endpoints: `GET /api/vendor/social-links` (own), `PUT /api/vendor/social-links`, `DELETE /api/vendor/social-links/:platform`, `GET /api/vendor/social-links/public/:userId`.
- Vendor search: `GET /api/vendor/search?q=...` also lives in `social-links.ts`.

## Business profile page (business-profile.tsx)
- Social media card added after the business info card at the bottom of `BusinessProfilePage`.
- Platforms: whatsapp, facebook, instagram, x, tiktok.
- Inline SVG icon components defined at top of file (`SocialIcon`).
- Loads from `/api/vendor/social-links` in a `useEffect` on mount (not in the useQuery).
- `useRef` is now imported in business-profile.tsx.

## Vendor public profile (vendor-public.tsx)
- Social links loaded via separate `useQuery` with key `['vendor-social-public', vendor?.userId]` calling `/api/vendor/social-links/public/${vendor.userId}`.
- Visit tracking: increments `syp-vendor-visits[vendorId]` in localStorage on every page mount.
- Social icons shown in the sticky header between back button and share button; only platforms with data are shown.
- `HeaderSocialIcon` and `HEADER_SOCIAL_PLATFORMS` are defined inline in the component function (TypeScript allows this).

## Following page (following.tsx)
- Full rewrite: Google-style autocomplete search hits `/api/vendor/search?q=...` with 280ms debounce.
- Sort dropdown: 'recent' (default) | 'name' | 'visited'.
- 'visited' sort reads `syp-vendor-visits` from localStorage.
- Clicking any vendor (list or autocomplete) also increments visit count.

## Voice recording (support.tsx + admin.tsx)
- `playRecBeep()` / `playAdminRecBeep()` — Web Audio API beep (880→660Hz, 0.25s) plays on mic press.
- User chat mic button now calls `startRecording()` directly (bypasses STT).
- Admin recording (`startAdminRec`) now: collects blobs via `ondataavailable`, creates data URL in `onstop`, passes `audioUrl` to `sendReply`. Added `adminChunksRef` and `adminRecSecsRef`.

## QR logo (vendor-dashboard.tsx)
- `imageSize` changed from 0.42 → 0.54, `margin` changed from 1 → 0.
