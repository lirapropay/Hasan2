---
name: Node 20 + supabase-js needs ws transport
description: supabase-js v2.108+ crashes at import on Node 20 without native WebSocket; fix via realtime.transport ws.
---

# Node 20 + supabase-js WebSocket crash

The rule: on Node.js 20 (no native WebSocket), `createClient()` from `@supabase/supabase-js` (realtime-js ≥2.108) throws at module load: "Node.js 20 detected without native WebSocket support."

**Why:** realtime-js eagerly resolves a WebSocket constructor when the client is created, even if realtime features are never used. The API server imports the client at startup, so the whole server crashes.

**How to apply:** every server-side `createClient()` call must pass `realtime: { transport: ws }` (with `import ws from "ws"`). Centralize on the single client in the api-server's supabase-admin lib — do not create ad-hoc inline `createClient` calls (one such inline call in an admin route was removed for this reason). `ws` + `@types/ws` are installed in the api-server package.
