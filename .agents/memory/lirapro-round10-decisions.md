---
name: LiraPro Round 10 UI changes
description: Complete-profile standalone page, email validation fix, layout stability fixes
---

## Complete-Profile Page Architecture
- Created `/app/complete-profile` as a **standalone route outside AppShell** (no header/BottomNav)
- Route added BEFORE `/app/*?` in outer Switch so it takes priority
- `ProfileCompletionGuard` component inside AppShell redirects all `/app/*` routes to `/app/complete-profile` when `profile.profileCompleted === false`
- `profile.tsx` `forceComplete` changed to `false`; added `useEffect` that also redirects — double safety net
- `complete-profile.tsx` uses 3-step form with slide animations: Step 0 (الهوية), Step 1 (التواصل), Step 2 (الموقع)
- Uses `react-hook-form` + `trigger(['field1', 'field2'])` for per-step validation before advancing
- `useGetProfile` in Guard requires `queryKey` property (not just `enabled`) — required by the api-client-react type definition

**Why:** User requested standalone page replacing forced modal, with Pro Max UX design.

## Email Validation Fix
- Changed TLD regex from `{2,}` to `{3,}` — check fires only after typing `.com` not `.co`
- Applied to: sign-in.tsx, sign-up.tsx, forgot-password.tsx

## Welcome Page Layout Fix
- Changed container from `minHeight: 290px` (height fluctuates) to `height: 290px; position: relative`
- Cards use `position: absolute; inset: 0` — layout never shifts when cards switch
