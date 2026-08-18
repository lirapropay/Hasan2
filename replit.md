# LiraPro - سعر الليرة

Currency, gold, and metals price tracking app for the Syrian market — live SYP exchange rates, gold/metal prices by region, price alerts, vendor listings, and a wallet/converter. Imported from an existing GitHub repo (`lirapropay/Myproject`) into this pnpm-workspace template.

## Run & Operate

- `pnpm --filter @workspace/syr-syp run dev` — frontend (artifact `artifacts/syr-syp`, web workflow)
- `pnpm --filter @workspace/api-server run dev` — backend API (artifact `artifacts/api-server`)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- Required env (Supabase-only DB — do NOT provision Replit's built-in Postgres for this project):
  `SESSION_SECRET`, `VITE_HCAPTCHA_SITE_KEY`, `ADMIN_TOKEN`, `METAL_PRICE_API_KEY`,
  `SUPABASE_DATABASE_URL`, `SUPABASE_SERVICE_KEY`, `SUPABASE_URL`,
  `VAPID_PRIVATE_KEY`, `VAPID_PUBLIC_KEY`, `VITE_SUPABASE_ANON_KEY`.
  All provided by the user (Aug 2026) and verified working. (`VITE_SUPABASE_URL` falls back to `SUPABASE_URL` in vite.config.ts.)
  Optional: `OPENAI_API_KEY` — support-chat AI replies are disabled without it.

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Frontend: React + Vite, Tailwind, shadcn/Radix UI (artifact `syr-syp`)
- API: Express 5 (artifact `api-server`)
- DB: Supabase Postgres + Drizzle ORM (via `SUPABASE_DATABASE_URL`, see `lib/db`)
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec in `lib/api-spec`)
- Build: esbuild (CJS bundle) for the API; Vite for the frontend
- Push notifications: `web-push` + VAPID keys; captcha: hCaptcha; metals pricing: metalpriceapi.com

## Where things live

- `artifacts/syr-syp/` — real frontend app (pages, components, context, data, assets)
- `artifacts/api-server/` — real backend: routes (admin, exchange, gold, metals, news, notifications, profile, push, vendor*, wallet, support-chat), services (rate/override/snapshot/notification/QR-login)
- `lib/db/` — Drizzle schema + client, reads `SUPABASE_DATABASE_URL`
- `lib/api-spec/openapi.yaml` — API contract source of truth
- `lib/api-client-react/`, `lib/api-zod/` — generated from the OpenAPI spec via codegen

## Architecture decisions

- Database is Supabase Postgres, explicitly chosen over Replit's built-in Postgres — do not swap this out or provision a Replit DB for this project.
- `lib/db` falls back to `DATABASE_URL` if `SUPABASE_DATABASE_URL` is unset, but this project should always set `SUPABASE_DATABASE_URL`.

## Product

Real-time SYP currency and gold/metal price tracking for Syria: home dashboard with live rates, currency/metal detail pages, price alerts, a converter/wallet, vendor profiles and applications, and an admin panel for managing rate overrides.

## User preferences

- Communicate with this user in Arabic.

## Gotchas

- All Drizzle tables (`rate_overrides`, `override_history`, etc.) already exist in the Supabase DB — schema is in sync as of Aug 2026 setup.
- Node.js here is v20 (no native WebSocket): `@supabase/supabase-js` crashes at import unless the `ws` package is passed via `realtime.transport` (done in `artifacts/api-server/src/lib/supabase-admin.ts`). Don't create extra `createClient` calls without it.
- `rsync` is not available in this environment; use `cp -a` for directory copies.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
