import { pgTable, text, boolean, timestamp, real } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export type UserRole = "user" | "vendor" | "admin";

// ─────────────────────────────────────────────────────────────────────────────
// SOURCE-OF-TRUTH NOTE
// The Supabase `profiles` table (managed by supabase-profile.ts) is the SINGLE
// SOURCE OF TRUTH for all user profile data: first_name, last_name, father_name,
// phone, birth_date, gender, governorate, city, address, avatar_url.
//
// The `users` table IS actively used for:
//   • `role`        – vendor / admin role tracking (vendor.ts, supabase-vendors.ts)
//   • `isBanned`    – user ban enforcement
//   • `profilePhoto` – secondary copy of avatar URL written best-effort by avatar.ts
//   • Wallet, session, and activity log foreign keys
//
// Do NOT read firstName/lastName/etc. from this table for display purposes.
// Always read from Supabase `profiles` instead.
// ─────────────────────────────────────────────────────────────────────────────
export const usersTable = pgTable("users", {
  supabaseId: text("supabase_id").primaryKey(),
  email: text("email").notNull(),
  role: text("role").notNull().default("user").$type<UserRole>(),
  // Secondary copy of avatar URL — written best-effort by avatar.ts; `profiles.avatar_url` is authoritative.
  profilePhoto: text("profile_photo"),
  loginProvider: text("login_provider").default("email"), // email | google | apple | github
  latitude: real("latitude"),
  longitude: real("longitude"),
  lastSeenAt: timestamp("last_seen_at"),
  isBanned: boolean("is_banned").notNull().default(false),
  bannedReason: text("banned_reason"),
  bannedUntil: timestamp("banned_until"),
  deletedAt: timestamp("deleted_at"),
  profileCompleted: boolean("profile_completed").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertUserSchema = createInsertSchema(usersTable).omit({
  createdAt: true,
  updatedAt: true,
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof usersTable.$inferSelect;
