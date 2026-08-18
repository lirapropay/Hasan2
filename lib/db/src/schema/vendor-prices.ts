import { pgTable, serial, text, real, boolean, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const vendorPricesTable = pgTable("vendor_prices", {
  id: serial("id").primaryKey(),
  vendorId: text("vendor_id").notNull(),
  categoryId: text("category_id").notNull(),
  itemName: text("item_name").notNull(),
  itemNameEn: text("item_name_en"),
  unit: text("unit").notNull().default("وحدة"),
  buyPrice: real("buy_price"),
  sellPrice: real("sell_price"),
  notes: text("notes"),
  governorate: text("governorate"),
  city: text("city"),
  isActive: boolean("is_active").notNull().default(true),
  updateFrequency: text("update_frequency").notNull().default("daily"),
  expiresAt: timestamp("expires_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertVendorPriceSchema = createInsertSchema(vendorPricesTable).omit({
  id: true,
  isActive: true,
  expiresAt: true,
  createdAt: true,
  updatedAt: true,
});

export const updateVendorPriceSchema = z.object({
  itemName: z.string().optional(),
  itemNameEn: z.string().optional().nullable(),
  buyPrice: z.number().positive().optional().nullable(),
  sellPrice: z.number().positive().optional().nullable(),
  unit: z.string().optional(),
  notes: z.string().optional().nullable(),
  governorate: z.string().optional().nullable(),
  city: z.string().optional().nullable(),
  isActive: z.boolean().optional(),
  updateFrequency: z.enum(["daily", "weekly", "monthly"]).optional(),
});

export type InsertVendorPrice = z.infer<typeof insertVendorPriceSchema>;
export type VendorPrice = typeof vendorPricesTable.$inferSelect;
