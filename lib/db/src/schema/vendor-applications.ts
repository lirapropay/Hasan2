import { pgTable, uuid, text, timestamp } from "drizzle-orm/pg-core";

export const vendorApplicationsTable = pgTable("vendor_applications", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id"),
  businessName: text("business_name").notNull(),
  ownerName: text("owner_name").notNull(),
  phone: text("phone").notNull(),
  email: text("email"),
  governorate: text("governorate"),
  city: text("city"),
  address: text("address"),
  category: text("category"),
  description: text("description"),
  documentUrl: text("document_url"),
  status: text("status").notNull().default("pending").$type<"pending" | "approved" | "rejected">(),
  rejectReason: text("reject_reason"),
  reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
  reviewedBy: uuid("reviewed_by"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export type VendorApplication = typeof vendorApplicationsTable.$inferSelect;
export type InsertVendorApplication = typeof vendorApplicationsTable.$inferInsert;
