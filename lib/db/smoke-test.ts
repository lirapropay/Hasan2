/**
 * Smoke test: verify that user login, profiles, and price alerts work correctly
 * after the clerk_id → supabase_id column rename.
 *
 * Run from workspace root:
 *   pnpm --filter @workspace/db run smoke-test
 *
 * Creates ephemeral rows under a recognisable synthetic ID,
 * exercises every relevant CRUD path, then cleans up — leaving the DB intact.
 */

import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import { eq, and } from "drizzle-orm";
import { usersTable } from "./src/schema/users.js";
import { priceAlertsTable } from "./src/schema/price-alerts.js";
import { vendorProfilesTable } from "./src/schema/vendor-profiles.js";
import type { VendorCategory } from "./src/schema/vendor-profiles.js";

// ── Helpers ── (declared early so they're available everywhere) ───────────────

import { randomUUID } from "crypto";

// ── DB setup ──────────────────────────────────────────────────────────────────

// Load .env from workspace root if not already set
import fs from "fs";
import path from "path";
const envPath = path.resolve(new URL(import.meta.url).pathname, "../../.env");
if (fs.existsSync(envPath)) {
  const lines = fs.readFileSync(envPath, "utf-8").split("\n");
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim();
    if (!process.env[key]) process.env[key] = val;
  }
}

const dbUrl = process.env.SUPABASE_DATABASE_URL ?? process.env.DATABASE_URL;
if (!dbUrl) {
  console.error("❌ SUPABASE_DATABASE_URL is not set. Cannot run smoke tests.");
  process.exit(1);
}

const pool = new pg.Pool({ connectionString: dbUrl });
const db = drizzle(pool, {
  schema: { usersTable, priceAlertsTable, vendorProfilesTable },
});

// ── Helpers ───────────────────────────────────────────────────────────────────

// Users & vendor_profiles use text supabase_id — any string works.
const TEST_SUPABASE_ID = `smoke-test-${Date.now()}`;
// price_alerts uses uuid supabase_id — must be a valid UUID.
const TEST_ALERT_USER_ID = randomUUID();
const TEST_EMAIL = `smoke+${Date.now()}@lirapro.test`;

let passed = 0;
let failed = 0;

function pass(label: string) {
  console.log(`  ✅ ${label}`);
  passed++;
}

function fail(label: string, err: unknown) {
  console.error(`  ❌ ${label}`);
  console.error("     ", err instanceof Error ? err.message : err);
  failed++;
}

// ── Tests ─────────────────────────────────────────────────────────────────────

async function testUserUpsertAndLookup() {
  console.log("\n📋 User upsert / lookup (supabase_id column)");

  // INSERT
  try {
    await db.insert(usersTable).values({
      supabaseId: TEST_SUPABASE_ID,
      email: TEST_EMAIL,
      role: "user",
    });
    pass("INSERT into users with supabase_id succeeds");
  } catch (e) {
    fail("INSERT into users with supabase_id", e);
    return; // can't continue without the user row
  }

  // SELECT by primary key (supabase_id)
  try {
    const rows = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.supabaseId, TEST_SUPABASE_ID));
    if (rows.length !== 1) throw new Error(`Expected 1 row, got ${rows.length}`);
    if (rows[0].email !== TEST_EMAIL) throw new Error(`Email mismatch: ${rows[0].email}`);
    pass("SELECT user by supabase_id returns correct row");
  } catch (e) {
    fail("SELECT user by supabase_id", e);
  }

  // UPDATE
  try {
    await db
      .update(usersTable)
      .set({ loginProvider: "google" })
      .where(eq(usersTable.supabaseId, TEST_SUPABASE_ID));
    const rows = await db
      .select({ loginProvider: usersTable.loginProvider })
      .from(usersTable)
      .where(eq(usersTable.supabaseId, TEST_SUPABASE_ID));
    if (rows[0]?.loginProvider !== "google") throw new Error("loginProvider not updated");
    pass("UPDATE user fields by supabase_id");
  } catch (e) {
    fail("UPDATE user fields by supabase_id", e);
  }
}

async function testPriceAlertCRUD() {
  console.log("\n🔔 Price alert CRUD (supabase_id FK column — uuid type)");
  // price_alerts.supabase_id references profiles(id) with a FK constraint,
  // so we must use a real profile's UUID (cannot use a synthetic ID here).
  // price_alerts.id is uuid with uuid_generate_v4() default.

  // Fetch a real profile ID from the DB to satisfy the FK.
  let realProfileId: string | undefined;
  try {
    const { rows } = await pool.query<{ id: string }>(
      "SELECT id FROM profiles LIMIT 1",
    );
    realProfileId = rows[0]?.id;
    if (!realProfileId) throw new Error("No profiles found in the database");
    pass(`Found existing profile for FK reference → ${realProfileId.slice(0, 8)}…`);
  } catch (e) {
    fail("Fetch existing profile for price_alerts FK test", e);
    return; // Cannot proceed without a valid profile ID
  }

  let alertId: string | undefined;

  // CREATE — uses realProfileId to satisfy the FK → profiles(id) constraint
  try {
    const rows = await db
      .insert(priceAlertsTable)
      .values({
        supabaseId: realProfileId,
        code: "USD",
        nameAr: "دولار أمريكي",
        type: "buy",
        targetPrice: 14000,
      })
      .returning({ id: priceAlertsTable.id });
    alertId = rows[0]?.id;
    if (!alertId) throw new Error("No id returned");
    pass(`CREATE price alert → id=${alertId}`);
  } catch (e) {
    fail("CREATE price alert", e);
  }

  // READ alerts for the profile via supabase_id column
  try {
    const rows = await db
      .select()
      .from(priceAlertsTable)
      .where(
        and(
          eq(priceAlertsTable.supabaseId, realProfileId),
          eq(priceAlertsTable.code, "USD"),
        ),
      );
    if (rows.length < 1) throw new Error("No test alert found for user");
    if (rows[0].code !== "USD") throw new Error(`Code mismatch: ${rows[0].code}`);
    pass(`READ price alerts by supabase_id (found ${rows.length} row(s) with code=USD)`);
  } catch (e) {
    fail("READ price alerts by supabase_id", e);
  }

  // UPDATE (mark triggered)
  if (alertId) {
    try {
      await db
        .update(priceAlertsTable)
        .set({ isTriggered: true, triggeredAt: new Date() })
        .where(
          and(
            eq(priceAlertsTable.id, alertId),
            eq(priceAlertsTable.supabaseId, realProfileId),
          ),
        );
      const rows = await db
        .select({ isTriggered: priceAlertsTable.isTriggered })
        .from(priceAlertsTable)
        .where(eq(priceAlertsTable.id, alertId));
      if (!rows[0]?.isTriggered) throw new Error("Alert not marked triggered");
      pass("UPDATE price alert → isTriggered=true");
    } catch (e) {
      fail("UPDATE price alert isTriggered", e);
    }
  }

  // DELETE
  if (alertId) {
    try {
      await db
        .delete(priceAlertsTable)
        .where(
          and(
            eq(priceAlertsTable.id, alertId),
            eq(priceAlertsTable.supabaseId, realProfileId),
          ),
        );
      const rows = await db
        .select()
        .from(priceAlertsTable)
        .where(eq(priceAlertsTable.id, alertId));
      if (rows.length !== 0) throw new Error("Row still exists after DELETE");
      pass("DELETE price alert by id + supabase_id");
    } catch (e) {
      fail("DELETE price alert", e);
    }
  }
}

async function testVendorProfileLookup() {
  console.log("\n🏪 Vendor profile upsert / lookup (supabase_id unique column)");

  let vendorId: number | undefined;

  // INSERT
  try {
    const rows = await db
      .insert(vendorProfilesTable)
      .values({
        supabaseId: TEST_SUPABASE_ID,
        businessName: "Smoke Test Exchange",
        fullName: "Smoke Test",
        email: TEST_EMAIL,
        phone: "0912345678",
        governorate: "دمشق",
        city: "دمشق",
        address: "شارع الاختبار",
        category: "currency" as VendorCategory,
      })
      .returning({ id: vendorProfilesTable.id });
    vendorId = rows[0]?.id;
    if (!vendorId) throw new Error("No id returned");
    pass(`INSERT vendor profile → id=${vendorId}`);
  } catch (e) {
    fail("INSERT vendor profile with supabase_id", e);
  }

  // SELECT by supabase_id
  if (vendorId) {
    try {
      const rows = await db
        .select()
        .from(vendorProfilesTable)
        .where(eq(vendorProfilesTable.supabaseId, TEST_SUPABASE_ID));
      if (rows.length !== 1) throw new Error(`Expected 1 row, got ${rows.length}`);
      if (rows[0].businessName !== "Smoke Test Exchange")
        throw new Error(`businessName mismatch: ${rows[0].businessName}`);
      pass("SELECT vendor profile by supabase_id returns correct row");
    } catch (e) {
      fail("SELECT vendor profile by supabase_id", e);
    }
  }

  // Cleanup vendor
  if (vendorId) {
    try {
      await db
        .delete(vendorProfilesTable)
        .where(eq(vendorProfilesTable.id, vendorId));
      pass("Cleanup: DELETE vendor profile");
    } catch (e) {
      fail("Cleanup vendor profile", e);
    }
  }
}

async function cleanup() {
  try {
    await db
      .delete(usersTable)
      .where(eq(usersTable.supabaseId, TEST_SUPABASE_ID));
    console.log("\n🧹 Cleanup: test user row removed");
  } catch {
    console.warn("⚠️  Could not remove test user row — manual cleanup may be needed");
  }
}

// ── Main ──────────────────────────────────────────────────────────────────────

async function main() {
  console.log("═══════════════════════════════════════════════════════");
  console.log("  LiraPro smoke test — supabase_id column verification");
  console.log(`  test_supabase_id = ${TEST_SUPABASE_ID}`);
  console.log("═══════════════════════════════════════════════════════");

  try {
    await testUserUpsertAndLookup();
    await testPriceAlertCRUD();
    await testVendorProfileLookup();
  } finally {
    await cleanup();
    await pool.end();
  }

  console.log("\n═══════════════════════════════════════════════════════");
  console.log(`  Results: ${passed} passed, ${failed} failed`);
  console.log("═══════════════════════════════════════════════════════\n");

  if (failed > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
