/**
 * LiraPro Supabase Schema Bootstrap
 *
 * Creates all custom Supabase tables that the API server depends on.
 * Run once on a fresh Supabase project:
 *
 *   pnpm --filter @workspace/db run setup-supabase
 *
 * Idempotent — safe to re-run on an existing database.
 */

import pg from "pg";

const { Pool } = pg;

const dbUrl =
  process.env.SUPABASE_DATABASE_URL ?? process.env.DATABASE_URL;
if (!dbUrl) {
  console.error(
    "❌ SUPABASE_DATABASE_URL is not set. Cannot apply Supabase schema.",
  );
  process.exit(1);
}

const pool = new Pool({ connectionString: dbUrl });

let errors = 0;

async function run(label: string, sql: string): Promise<void> {
  try {
    await pool.query(sql);
    console.log(`  ✅ ${label}`);
  } catch (err) {
    const e = err as NodeJS.ErrnoException & { code?: string };
    const alreadyExists =
      ["42701", "42710", "42P07", "42P16"].includes(e.code ?? "") ||
      e.message?.includes("already exists");
    if (alreadyExists) {
      console.log(`  ⏭  ${label} (already exists)`);
    } else {
      console.error(`  ❌ ${label}: [${e.code ?? "?"}] ${e.message}`);
      errors++;
    }
  }
}

async function main(): Promise<void> {
  console.log("\n🔧 Applying LiraPro Supabase schema...\n");

  // ── profiles ─────────────────────────────────────────────────────────────
  console.log("📋 profiles");
  await run(
    "CREATE TABLE profiles",
    `CREATE TABLE IF NOT EXISTS public.profiles (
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
    )`,
  );
  // Idempotent column additions for deployments that already have the table
  await run("ADD COLUMN profiles.profile_photo", `ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS profile_photo text`);
  await run("ADD COLUMN profiles.full_name",     `ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS full_name text`);
  await run("ADD COLUMN profiles.username",      `ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS username text`);

  await run("ENABLE RLS profiles", `ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY`);
  // Explicitly drop the insecure UPDATE policy if it was created by an earlier migration run.
  // Profile mutations must only go through the service-role API server, not the client SDK.
  await run(
    "DROP insecure update policy (if exists)",
    `DO $$ BEGIN
       DROP POLICY IF EXISTS "profiles: users update own" ON public.profiles;
     EXCEPTION WHEN OTHERS THEN NULL; END $$`,
  );
  await run(
    "POLICY profiles: users read own",
    `DO $$ BEGIN
       CREATE POLICY "profiles: users read own" ON public.profiles
         FOR SELECT USING (auth.uid() = id);
     EXCEPTION WHEN duplicate_object THEN NULL; END $$`,
  );
  // No client UPDATE policy — all profile mutations go through the service-role API server.
  await run(
    "FUNCTION handle_new_user",
    `CREATE OR REPLACE FUNCTION public.handle_new_user()
     RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER AS $$
     BEGIN
       INSERT INTO public.profiles (id, email, created_at, updated_at)
       VALUES (new.id, new.email, now(), now())
       ON CONFLICT (id) DO NOTHING;
       RETURN new;
     END;
     $$`,
  );
  await run(
    "DROP old trigger",
    `DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users`,
  );
  await run(
    "CREATE TRIGGER on_auth_user_created",
    `CREATE TRIGGER on_auth_user_created
       AFTER INSERT ON auth.users
       FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user()`,
  );

  // ── bans ─────────────────────────────────────────────────────────────────
  console.log("\n🚫 bans");
  await run(
    "CREATE TABLE bans",
    `CREATE TABLE IF NOT EXISTS public.bans (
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
    )`,
  );
  await run("ENABLE RLS bans", `ALTER TABLE public.bans ENABLE ROW LEVEL SECURITY`);

  // ── app_settings ──────────────────────────────────────────────────────────
  console.log("\n⚙️  app_settings");
  await run(
    "CREATE TABLE app_settings",
    `CREATE TABLE IF NOT EXISTS public.app_settings (
      key         text    PRIMARY KEY,
      value       text,
      value_json  jsonb,
      updated_at  timestamptz NOT NULL DEFAULT now()
    )`,
  );
  await run("ENABLE RLS app_settings", `ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY`);

  // ── admin_logs ────────────────────────────────────────────────────────────
  console.log("\n📝 admin_logs");
  await run(
    "CREATE TABLE admin_logs",
    `CREATE TABLE IF NOT EXISTS public.admin_logs (
      id           uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
      action       text        NOT NULL,
      target_type  text,
      target_id    text,
      actor_id     text,
      details      text,
      created_at   timestamptz NOT NULL DEFAULT now()
    )`,
  );
  await run("ENABLE RLS admin_logs", `ALTER TABLE public.admin_logs ENABLE ROW LEVEL SECURITY`);

  // ── notifications ─────────────────────────────────────────────────────────
  console.log("\n🔔 notifications");
  await run(
    "CREATE TABLE notifications",
    `CREATE TABLE IF NOT EXISTS public.notifications (
      id          uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id     uuid        NOT NULL,
      title       text        NOT NULL,
      body        text,
      type        text        NOT NULL DEFAULT 'info',
      read        boolean     NOT NULL DEFAULT false,
      created_at  timestamptz NOT NULL DEFAULT now()
    )`,
  );
  await run("ENABLE RLS notifications", `ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY`);
  await run(
    "INDEX notifications.user_id",
    `CREATE INDEX IF NOT EXISTS notifications_user_id_idx ON public.notifications(user_id)`,
  );
  await run(
    "POLICY notifications: users read own",
    `DO $$ BEGIN
       CREATE POLICY "notifications: users read own" ON public.notifications
         FOR SELECT USING (auth.uid() = user_id);
     EXCEPTION WHEN duplicate_object THEN NULL; END $$`,
  );
  await run(
    "POLICY notifications: users update read flag",
    `DO $$ BEGIN
       CREATE POLICY "notifications: users update read" ON public.notifications
         FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
     EXCEPTION WHEN duplicate_object THEN NULL; END $$`,
  );

  // ── delete_requests ───────────────────────────────────────────────────────
  console.log("\n🗑️  delete_requests");
  await run(
    "CREATE TABLE delete_requests",
    `CREATE TABLE IF NOT EXISTS public.delete_requests (
      id           uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id      uuid        NOT NULL,
      reason       text,
      status       text        NOT NULL DEFAULT 'pending',
      reviewed_at  timestamptz,
      created_at   timestamptz NOT NULL DEFAULT now()
    )`,
  );
  await run("ENABLE RLS delete_requests", `ALTER TABLE public.delete_requests ENABLE ROW LEVEL SECURITY`);

  // ── vendors ───────────────────────────────────────────────────────────────
  console.log("\n🏪 vendors");
  await run(
    "CREATE TABLE vendors",
    `CREATE TABLE IF NOT EXISTS public.vendors (
      id             uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id        uuid        UNIQUE,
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
    )`,
  );
  // Idempotent column additions for deployments that already have the table
  await run("ADD COLUMN vendors.description", `ALTER TABLE public.vendors ADD COLUMN IF NOT EXISTS description text`);

  await run("ENABLE RLS vendors", `ALTER TABLE public.vendors ENABLE ROW LEVEL SECURITY`);
  await run(
    "POLICY vendors: public read active",
    `DO $$ BEGIN
       CREATE POLICY "vendors: public read active" ON public.vendors
         FOR SELECT USING (is_active = true);
     EXCEPTION WHEN duplicate_object THEN NULL; END $$`,
  );
  await run(
    "FK vendors.user_id → profiles.id",
    `ALTER TABLE public.vendors
       ADD CONSTRAINT vendors_user_id_fkey
       FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE SET NULL`,
  );

  // ── vendor_prices ─────────────────────────────────────────────────────────
  console.log("\n💰 vendor_prices");
  await run(
    "CREATE TABLE vendor_prices",
    `CREATE TABLE IF NOT EXISTS public.vendor_prices (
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
    )`,
  );
  // Idempotent column addition for existing deployments
  await run("ADD COLUMN vendor_prices.expires_at", `ALTER TABLE public.vendor_prices ADD COLUMN IF NOT EXISTS expires_at timestamptz`);

  await run("ENABLE RLS vendor_prices", `ALTER TABLE public.vendor_prices ENABLE ROW LEVEL SECURITY`);
  await run(
    "POLICY vendor_prices: public read active",
    `DO $$ BEGIN
       CREATE POLICY "vendor_prices: public read active" ON public.vendor_prices
         FOR SELECT USING (is_active = true);
     EXCEPTION WHEN duplicate_object THEN NULL; END $$`,
  );

  // ── vendor_followers ──────────────────────────────────────────────────────
  console.log("\n👥 vendor_followers");
  await run(
    "CREATE TABLE vendor_followers",
    `CREATE TABLE IF NOT EXISTS public.vendor_followers (
      id                     uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
      vendor_id              uuid        NOT NULL REFERENCES public.vendors(id) ON DELETE CASCADE,
      follower_user_id       uuid        NOT NULL,
      follower_display_name  text,
      followed_at            timestamptz NOT NULL DEFAULT now(),
      created_at             timestamptz NOT NULL DEFAULT now(),
      UNIQUE (vendor_id, follower_user_id)
    )`,
  );
  await run("ENABLE RLS vendor_followers", `ALTER TABLE public.vendor_followers ENABLE ROW LEVEL SECURITY`);

  // ── vendor_follower_actions ───────────────────────────────────────────────
  console.log("\n🚧 vendor_follower_actions");
  await run(
    "CREATE TABLE vendor_follower_actions",
    `CREATE TABLE IF NOT EXISTS public.vendor_follower_actions (
      id                uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
      vendor_id         uuid        NOT NULL REFERENCES public.vendors(id) ON DELETE CASCADE,
      follower_user_id  uuid        NOT NULL,
      action            text        NOT NULL,
      created_at        timestamptz NOT NULL DEFAULT now(),
      updated_at        timestamptz NOT NULL DEFAULT now(),
      UNIQUE (vendor_id, follower_user_id, action)
    )`,
  );
  await run("ENABLE RLS vendor_follower_actions", `ALTER TABLE public.vendor_follower_actions ENABLE ROW LEVEL SECURITY`);

  // ── vendor_ratings ────────────────────────────────────────────────────────
  console.log("\n⭐ vendor_ratings");
  await run(
    "CREATE TABLE vendor_ratings",
    `CREATE TABLE IF NOT EXISTS public.vendor_ratings (
      id          uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
      vendor_id   uuid        NOT NULL REFERENCES public.vendors(id) ON DELETE CASCADE,
      user_id     uuid        NOT NULL,
      rating      numeric     NOT NULL CHECK (rating >= 1 AND rating <= 5),
      message     text,
      created_at  timestamptz NOT NULL DEFAULT now(),
      updated_at  timestamptz NOT NULL DEFAULT now(),
      UNIQUE (vendor_id, user_id)
    )`,
  );
  await run("ENABLE RLS vendor_ratings", `ALTER TABLE public.vendor_ratings ENABLE ROW LEVEL SECURITY`);
  await run(
    "POLICY vendor_ratings: public read",
    `DO $$ BEGIN
       CREATE POLICY "vendor_ratings: public read" ON public.vendor_ratings
         FOR SELECT USING (true);
     EXCEPTION WHEN duplicate_object THEN NULL; END $$`,
  );

  // ── vendor_reports ────────────────────────────────────────────────────────
  console.log("\n🚨 vendor_reports");
  await run(
    "CREATE TABLE vendor_reports",
    `CREATE TABLE IF NOT EXISTS public.vendor_reports (
      id                uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
      rating_id         uuid        REFERENCES public.vendor_ratings(id) ON DELETE CASCADE,
      reporter_user_id  uuid        NOT NULL,
      reason            text        NOT NULL,
      created_at        timestamptz NOT NULL DEFAULT now()
    )`,
  );
  await run("ENABLE RLS vendor_reports", `ALTER TABLE public.vendor_reports ENABLE ROW LEVEL SECURITY`);

  // ── summary ───────────────────────────────────────────────────────────────
  const { rows } = await pool.query<{ tablename: string }>(
    `SELECT tablename FROM pg_tables WHERE schemaname='public' ORDER BY tablename`,
  );
  console.log(
    "\n📦 Public tables:",
    rows.map((r) => r.tablename).join(", "),
  );

  if (errors > 0) {
    console.error(`\n❌ ${errors} error(s) occurred — review output above.`);
    process.exitCode = 1;
  } else {
    console.log("\n✅ Supabase schema setup complete\n");
  }

  await pool.end();
}

main().catch((err: Error) => {
  console.error("Fatal:", err.message);
  process.exit(1);
});
