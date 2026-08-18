import { Router, type IRouter } from "express";
import { eq, and, desc } from "drizzle-orm";
import { db, vendorProfilesTable, type VendorCategory } from "@workspace/db";
import { supabaseAdmin } from "../lib/supabase-admin.js";

const router: IRouter = Router();

interface VendorRow {
  id: string;
  user_id: string;
  business_name: string;
  logo_url: string | null;
  is_active: boolean;
  is_golden: boolean | null;
  governorate: string | null;
  city: string | null;
  phone: string | null;
  address: string | null;
  trust_score: number | null;
}

interface PriceRow {
  id: string;
  vendor_id: string;
  category_id: string;
  item_name: string;
  item_name_en: string | null;
  buy_price: number | null;
  sell_price: number | null;
  unit: string;
  notes: string | null;
  governorate: string | null;
  city: string | null;
  updated_at: string;
  is_active: boolean;
  update_frequency: string | null;
}

// Returns false if price should be hidden from public (fully expired)
function isPriceExpired(row: Pick<PriceRow, 'updated_at' | 'update_frequency'>): boolean {
  const frequency = row.update_frequency ?? 'daily';
  const h = 3_600_000;
  const expireMs = frequency === 'daily' ? 48 * h : frequency === 'weekly' ? 7 * 24 * h : 30 * 24 * h;
  const elapsed = Date.now() - new Date(row.updated_at).getTime();
  return elapsed >= expireMs;
}

function isPriceStale(row: Pick<PriceRow, 'updated_at' | 'update_frequency'>): boolean {
  const frequency = row.update_frequency ?? 'daily';
  const h = 3_600_000;
  const staleMs  = frequency === 'daily' ? 24 * h : frequency === 'weekly' ? 5 * 24 * h : 15 * 24 * h;
  const expireMs = frequency === 'daily' ? 48 * h : frequency === 'weekly' ? 7 * 24 * h : 30 * 24 * h;
  const elapsed = Date.now() - new Date(row.updated_at).getTime();
  return elapsed >= staleMs && elapsed < expireMs;
}

interface AggregatedPrice {
  productNameAr: string;
  productName: string;
  category: string;
  unit: string;
  currency: string;
  avgPrice: number;
  minPrice: number;
  maxPrice: number;
  weightedAvg: number;
  sourceCount: number;
  governorate: string | null;
  sources: Array<{
    vendorId: string;
    businessName: string;
    phone: string | null;
    address: string | null;
    logoUrl: string | null;
    isGolden: boolean;
    badge_type: string;
    avgRating: number | null;
    ratingCount: number;
    price: number;
    priceBuy: number | null;
    priceSell: number | null;
    trustScore: number;
    governorate: string | null;
    city: string | null;
    notes: string | null;
    updatedAt: string;
    isStale: boolean;
  }>;
}

function rowPrice(row: { buy_price: number | null; sell_price: number | null }): number {
  if (row.buy_price != null && row.sell_price != null) return (row.buy_price + row.sell_price) / 2;
  return row.sell_price ?? row.buy_price ?? 0;
}

// ── GET /market/prices ────────────────────────────────────────────────────────
// ?category=fuel&governorate=دمشق
router.get("/market/prices", async (req, res): Promise<void> => {
  try {
    const { category, governorate } = req.query as { category?: string; governorate?: string };

    // Fetch active vendor_prices, vendors, and ratings in parallel
    const [pricesResult, vendorsResult, ratingsResult] = await Promise.all([
      supabaseAdmin!.from("vendor_prices").select("*").eq("is_active", true),
      supabaseAdmin!.from("vendors").select("id, user_id, business_name, logo_url, is_active, is_golden, badge_type, governorate, city, phone, address, trust_score").eq("is_active", true),
      supabaseAdmin!.from("vendor_ratings").select("vendor_id, rating"),
    ]);

    if (pricesResult.error || vendorsResult.error) {
      req.log.error({ pe: pricesResult.error, ve: vendorsResult.error }, "Failed to fetch market prices from Supabase");
      res.status(500).json({ error: "Internal server error" });
      return;
    }

    // Build vendor map: vendors.id → vendor data
    const vendorMap = new Map<string, VendorRow>();
    for (const v of (vendorsResult.data ?? []) as VendorRow[]) {
      vendorMap.set(v.id, v);
    }

    // Build rating aggregates: vendorId → {sum, count}
    const ratingAgg = new Map<string, { sum: number; count: number }>();
    for (const r of (ratingsResult.data ?? []) as { vendor_id: string; rating: number }[]) {
      const cur = ratingAgg.get(r.vendor_id) ?? { sum: 0, count: 0 };
      cur.sum += r.rating; cur.count += 1;
      ratingAgg.set(r.vendor_id, cur);
    }

    // Apply category filter, then filter out expired prices
    let prices = (pricesResult.data ?? []) as PriceRow[];
    if (category) prices = prices.filter(p => p.category_id === category);
    prices = prices.filter(p => !isPriceExpired(p));

    // Group by itemName + categoryId + unit
    const grouped = new Map<string, AggregatedPrice>();

    for (const row of prices) {
      const vendor = vendorMap.get(row.vendor_id);
      if (!vendor) continue; // orphaned price or inactive vendor

      // Apply governorate filter on vendor's governorate
      if (governorate && vendor.governorate !== governorate) continue;

      const price = rowPrice(row);
      if (price <= 0) continue;

      const key = `${row.category_id}::${row.item_name}::${row.unit}`;
      if (!grouped.has(key)) {
        grouped.set(key, {
          productNameAr: row.item_name,
          productName: row.item_name_en ?? row.item_name,
          category: row.category_id,
          unit: row.unit,
          currency: "SYP",
          avgPrice: 0,
          minPrice: Infinity,
          maxPrice: -Infinity,
          weightedAvg: 0,
          sourceCount: 0,
          governorate: governorate ?? null,
          sources: [],
        });
      }
      const entry = grouped.get(key)!;
      entry.sources.push({
        vendorId: vendor.id,
        businessName: vendor.business_name,
        phone: vendor.phone ?? null,
        address: vendor.address ?? null,
        logoUrl: vendor.logo_url ?? null,
        isGolden: vendor.is_golden ?? false,
        badge_type: (vendor as unknown as Record<string, unknown>).badge_type as string ?? 'none',
        avgRating: (() => { const r = ratingAgg.get(vendor.id); return r && r.count > 0 ? Math.round((r.sum / r.count) * 10) / 10 : null; })(),
        ratingCount: ratingAgg.get(vendor.id)?.count ?? 0,
        price,
        priceBuy: row.buy_price,
        priceSell: row.sell_price,
        trustScore: (vendor.trust_score ?? 5) * 10,
        governorate: row.governorate ?? vendor.governorate,
        city: row.city ?? vendor.city,
        notes: row.notes,
        updatedAt: row.updated_at,
        isStale: isPriceStale(row),
      });
      if (price < entry.minPrice) entry.minPrice = price;
      if (price > entry.maxPrice) entry.maxPrice = price;
    }

    // Compute averages with anomaly exclusion (IQR method)
    for (const entry of grouped.values()) {
      if (entry.sources.length === 0) continue;

      let activeSources = entry.sources;
      if (entry.sources.length >= 4) {
        const sorted = [...entry.sources].sort((a, b) => a.price - b.price);
        const q1 = sorted[Math.floor(sorted.length * 0.25)].price;
        const q3 = sorted[Math.floor(sorted.length * 0.75)].price;
        const iqr = q3 - q1;
        const lower = q1 - 1.5 * iqr;
        const upper = q3 + 1.5 * iqr;
        const filtered = entry.sources.filter(s => s.price >= lower && s.price <= upper);
        if (filtered.length > 0) activeSources = filtered;
      }

      const total = activeSources.reduce((s, src) => s + src.price, 0);
      entry.avgPrice = total / activeSources.length;

      let weightedSum = 0;
      let weightTotal = 0;
      for (const src of activeSources) {
        const w = src.trustScore / 100;
        weightedSum += src.price * w;
        weightTotal += w;
      }
      entry.weightedAvg = weightTotal > 0 ? weightedSum / weightTotal : entry.avgPrice;
      entry.sourceCount = activeSources.length;
      entry.minPrice = Math.min(...activeSources.map(s => s.price));
      entry.maxPrice = Math.max(...activeSources.map(s => s.price));
      if (!isFinite(entry.minPrice)) entry.minPrice = entry.avgPrice;
      if (!isFinite(entry.maxPrice)) entry.maxPrice = entry.avgPrice;
    }

    // Sort by highest trust score of first source
    const result = Array.from(grouped.values()).sort((a, b) => {
      const aScore = a.sources[0]?.trustScore ?? 0;
      const bScore = b.sources[0]?.trustScore ?? 0;
      return bScore - aScore;
    });

    res.setHeader("Cache-Control", "no-store");
    res.json(result);
  } catch (err) {
    req.log.error({ err }, "Failed to get market prices");
    res.status(500).json({ error: "Internal server error" });
  }
});

// ── GET /market/vendors ───────────────────────────────────────────────────────
// Public list of active vendors (for display on pages)
router.get("/market/vendors", async (req, res): Promise<void> => {
  try {
    const { category, governorate } = req.query as { category?: string; governorate?: string };
    const vendors = await db.select({
      id: vendorProfilesTable.id,
      businessName: vendorProfilesTable.businessName,
      category: vendorProfilesTable.category,
      governorate: vendorProfilesTable.governorate,
      city: vendorProfilesTable.city,
      logoUrl: vendorProfilesTable.logoUrl,
      trustScore: vendorProfilesTable.trustScore,
    })
    .from(vendorProfilesTable)
    .where(
      and(
        eq(vendorProfilesTable.isActive, true),
        category ? eq(vendorProfilesTable.category, category as VendorCategory) : undefined,
        governorate ? eq(vendorProfilesTable.governorate, governorate) : undefined,
      )
    )
    .orderBy(desc(vendorProfilesTable.trustScore));
    res.json(vendors);
  } catch (err) {
    req.log.error({ err }, "Failed to get market vendors");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
