import { pgTable, serial, text, real, timestamp, index } from "drizzle-orm/pg-core";

export const rateSnapshotsTable = pgTable("rate_snapshots", {
  id: serial("id").primaryKey(),
  symbol: text("symbol").notNull(),
  priceSYP: real("price_syp").notNull(),
  priceUSD: real("price_usd"),
  capturedAt: timestamp("captured_at").notNull().defaultNow(),
}, (table) => ({
  symbolCapturedAtIdx: index("rate_snapshots_symbol_captured_at_idx").on(table.symbol, table.capturedAt),
}));

export type RateSnapshotRow = typeof rateSnapshotsTable.$inferSelect;
