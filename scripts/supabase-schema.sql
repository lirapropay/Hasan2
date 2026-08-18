-- ============================================================
-- LiraPro Supabase Schema (reference copy)
-- For execution, use the canonical TypeScript runner:
--   pnpm --filter @workspace/db run setup-supabase
--
-- This file documents the intended schema. The TypeScript runner
-- (lib/db/supabase-schema.ts) is idempotent and handles conflicts.
-- ============================================================

-- ── profiles ──────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.profiles (
  id                uuid        PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email             text,
  first_name        text,
  last_name         text,
  father_name       text,
  phone             text,
  birth_date        text,
  gender            text,
  governorate       text,
  city              text,
  address           text,
  avatar_url        text,
  profile_photo     text,
  full_name         text,
  username          text,
  role              text        NOT NULL DEFAULT 'user',
  account_type      text        NOT NULL DEFAULT 'personal',
  profile_completed boolean     NOT NULL DEFAULT false,
  is_verified       boolean     NOT NULL DEFAULT false,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Users may only read their own profile via client SDK.
-- All mutations (including profile updates) go through the service-role API server.
-- IMPORTANT: no UPDATE policy is created here. Granting UPDATE to auth.uid() would
-- allow users to escalate their own role/account_type/is_verified via the Supabase client.
CREATE POLICY "profiles: users read own" ON public.profiles
  FOR SELECT USING (auth.uid() = id);

-- If migrating an existing deployment that had an insecure update policy:
-- DROP POLICY IF EXISTS "profiles: users update own" ON public.profiles;

-- Auto-create a profile row when a new auth.users row is inserted
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, created_at, updated_at)
  VALUES (new.id, new.email, now(), now())
  ON CONFLICT (id) DO NOTHING;
  RETURN new;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();

-- ── bans ──────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.bans (
  user_id                 uuid        PRIMARY KEY,
  banned                  boolean     NOT NULL DEFAULT false,
  ban_reason              text,
  banned_at               timestamptz,
  restricted              boolean     NOT NULL DEFAULT false,
  restricted_until        timestamptz,
  restrict_reason         text,
  soft_deleted            boolean     NOT NULL DEFAULT false,
  deleted_at              timestamptz,
  delete_reason           text,
  permanently_deleted     boolean     NOT NULL DEFAULT false,
  permanently_deleted_at  timestamptz,
  updated_at              timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.bans ENABLE ROW LEVEL SECURITY;

-- ── app_settings ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.app_settings (
  key         text    PRIMARY KEY,
  value       text,
  value_json  jsonb,
  updated_at  timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;

-- ── admin_logs ────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.admin_logs (
  id           uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  action       text        NOT NULL,
  target_type  text,
  target_id    text,
  actor_id     text,
  details      text,
  created_at   timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.admin_logs ENABLE ROW LEVEL SECURITY;

-- ── notifications ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.notifications (
  id          uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid        NOT NULL,
  title       text        NOT NULL,
  body        text,
  type        text        NOT NULL DEFAULT 'info',
  read        boolean     NOT NULL DEFAULT false,
  created_at  timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS notifications_user_id_idx ON public.notifications(user_id);

CREATE POLICY "notifications: users read own" ON public.notifications
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "notifications: users update read" ON public.notifications
  FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- ── delete_requests ───────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.delete_requests (
  id           uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      uuid        NOT NULL,
  reason       text,
  status       text        NOT NULL DEFAULT 'pending',
  reviewed_at  timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.delete_requests ENABLE ROW LEVEL SECURITY;

-- ── vendors ───────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.vendors (
  id             uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id        uuid        UNIQUE REFERENCES public.profiles(id) ON DELETE SET NULL,
  supabase_id    uuid,
  business_name  text        NOT NULL DEFAULT '',
  owner_name     text,
  description    text,
  phone          text,
  email          text,
  governorate    text,
  city           text,
  address        text,
  category_ids   text[]      NOT NULL DEFAULT '{}',
  trust_score    numeric     NOT NULL DEFAULT 5,
  is_golden      boolean     NOT NULL DEFAULT false,
  badge_type     text        NOT NULL DEFAULT 'none',
  is_active      boolean     NOT NULL DEFAULT true,
  verified       boolean     NOT NULL DEFAULT false,
  logo_url       text,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.vendors ENABLE ROW LEVEL SECURITY;

CREATE POLICY "vendors: public read active" ON public.vendors
  FOR SELECT USING (is_active = true);

-- ── vendor_prices ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.vendor_prices (
  id                uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  vendor_id         uuid        NOT NULL REFERENCES public.vendors(id) ON DELETE CASCADE,
  category_id       text,
  item_name         text        NOT NULL DEFAULT '',
  item_name_en      text,
  buy_price         numeric,
  sell_price        numeric,
  unit              text,
  notes             text,
  governorate       text,
  city              text,
  is_active         boolean     NOT NULL DEFAULT true,
  update_frequency  text        NOT NULL DEFAULT 'daily',
  expires_at        timestamptz,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.vendor_prices ENABLE ROW LEVEL SECURITY;

CREATE POLICY "vendor_prices: public read active" ON public.vendor_prices
  FOR SELECT USING (is_active = true);

-- ── vendor_followers ──────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.vendor_followers (
  id                     uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  vendor_id              uuid        NOT NULL REFERENCES public.vendors(id) ON DELETE CASCADE,
  follower_user_id       uuid        NOT NULL,
  follower_display_name  text,
  followed_at            timestamptz NOT NULL DEFAULT now(),
  created_at             timestamptz NOT NULL DEFAULT now(),
  UNIQUE (vendor_id, follower_user_id)
);

ALTER TABLE public.vendor_followers ENABLE ROW LEVEL SECURITY;

-- ── vendor_follower_actions ───────────────────────────────
CREATE TABLE IF NOT EXISTS public.vendor_follower_actions (
  id                uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  vendor_id         uuid        NOT NULL REFERENCES public.vendors(id) ON DELETE CASCADE,
  follower_user_id  uuid        NOT NULL,
  action            text        NOT NULL,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  UNIQUE (vendor_id, follower_user_id, action)
);

ALTER TABLE public.vendor_follower_actions ENABLE ROW LEVEL SECURITY;

-- ── vendor_ratings ────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.vendor_ratings (
  id          uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  vendor_id   uuid        NOT NULL REFERENCES public.vendors(id) ON DELETE CASCADE,
  user_id     uuid        NOT NULL,
  rating      numeric     NOT NULL CHECK (rating >= 1 AND rating <= 5),
  message     text,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (vendor_id, user_id)
);

ALTER TABLE public.vendor_ratings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "vendor_ratings: public read" ON public.vendor_ratings
  FOR SELECT USING (true);

-- ── vendor_reports ────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.vendor_reports (
  id                uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  rating_id         uuid        REFERENCES public.vendor_ratings(id) ON DELETE CASCADE,
  reporter_user_id  uuid        NOT NULL,
  reason            text        NOT NULL,
  created_at        timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.vendor_reports ENABLE ROW LEVEL SECURITY;
