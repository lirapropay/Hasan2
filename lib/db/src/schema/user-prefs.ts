import { pgTable, text, timestamp } from "drizzle-orm/pg-core";

export const userPrefsTable = pgTable("user_prefs", {
  userId: text("user_id").primaryKey(),
  notificationReadIds: text("notification_read_ids").notNull().default("[]"),
  notificationDismissedIds: text("notification_dismissed_ids").notNull().default("[]"),
  vendorRatings: text("vendor_ratings").notNull().default("{}"),
  notificationPrefs: text("notification_prefs").notNull().default("{}"),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export type UserPrefs = typeof userPrefsTable.$inferSelect;
