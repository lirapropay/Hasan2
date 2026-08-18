import { db, rateSnapshotsTable } from "@workspace/db";
import { and, eq, gte, asc } from "drizzle-orm";
import { fetchMetalPriceApi, getFxRates, getMetalPriceUSD } from "./metalpriceapi.js";
import { getActiveSypRate } from "./sypRateService.js";
import { getGoldOverride, getMetalOverride } from "./goldMetalRateService.js";
import { logger } from "../lib/logger.js";

const CURRENCY_CODES = ["USD", "EUR", "TRY", "GBP", "AED", "SAR"];
const METAL_SYMBOLS = ["XAU", "XAG", "XPT", "XPD", "XCU"];
const FALLBACK_METAL_USD: Record<string, number> = { XAU: 4700, XAG: 77, XPT: 2070, XPD: 1540, XCU: 4.5 };
const GRAMS_PER_TROY_OUNCE = 31.1035;

export type HistoryPeriod = "daily" | "weekly" | "monthly";

function periodToRange(period: HistoryPeriod): { since: Date; bucketMs: number } {
  const now = Date.now();
  if (period === "daily") return { since: new Date(now - 24 * 60 * 60 * 1000), bucketMs: 60 * 60 * 1000 };
  if (period === "weekly") return { since: new Date(now - 7 * 24 * 60 * 60 * 1000), bucketMs: 6 * 60 * 60 * 1000 };
  return { since: new Date(now - 30 * 24 * 60 * 60 * 1000), bucketMs: 24 * 60 * 60 * 1000 };
}

/** Captures a snapshot of all tracked currency/metal/gold rates. Called on an interval. */
export async function captureRateSnapshots(): Promise<void> {
  try {
    const sypRate = await getActiveSypRate();
    const rows: { symbol: string; priceSYP: number; priceUSD: number | null }[] = [];

    try {
      const data = await fetchMetalPriceApi();
      const fx = getFxRates(data, sypRate);
      for (const code of CURRENCY_CODES) {
        if (code === "USD") { rows.push({ symbol: "USD", priceSYP: sypRate, priceUSD: 1 }); continue; }
        const codeVsUsd = fx[code];
        if (codeVsUsd && codeVsUsd > 0) {
          rows.push({ symbol: code, priceSYP: sypRate / codeVsUsd, priceUSD: 1 / codeVsUsd });
        }
      }

      const metalOverrides = await Promise.all(METAL_SYMBOLS.map((s) => getMetalOverride(s)));
      METAL_SYMBOLS.forEach((symbol, i) => {
        let priceUSD = getMetalPriceUSD(data, symbol);
        if (!priceUSD || priceUSD <= 0) priceUSD = FALLBACK_METAL_USD[symbol] ?? 0;
        const ovr = metalOverrides[i];
        const priceSYP = ovr?.isManual ? ovr.priceSYP : priceUSD * sypRate;
        rows.push({ symbol, priceSYP, priceUSD });
      });
    } catch (err) {
      logger.error({ err }, "rateSnapshotService: failed to fetch live fx/metal data, capturing SYP only");
      rows.push({ symbol: "USD", priceSYP: sypRate, priceUSD: 1 });
    }

    const goldOverride = await getGoldOverride();
    if (goldOverride) {
      rows.push({ symbol: "GOLD_GRAM", priceSYP: goldOverride.pricePerGramSYP, priceUSD: null });
    } else {
      const xau = rows.find((r) => r.symbol === "XAU");
      if (xau) rows.push({ symbol: "GOLD_GRAM", priceSYP: xau.priceSYP / GRAMS_PER_TROY_OUNCE, priceUSD: (xau.priceUSD ?? 0) / GRAMS_PER_TROY_OUNCE });
    }

    if (rows.length === 0) return;

    await db.insert(rateSnapshotsTable).values(
      rows.map((r) => ({ symbol: r.symbol, priceSYP: r.priceSYP, priceUSD: r.priceUSD ?? undefined })),
    );
  } catch (err) {
    logger.error({ err }, "rateSnapshotService: failed to capture snapshot");
  }
}

export interface HistoryPoint {
  timestamp: string;
  rate: number;
}

/**
 * Returns real captured price history for a symbol within the given period.
 * Only ever returns actually-captured snapshots — never synthetic/random data.
 */
export async function getRateHistory(symbol: string, period: HistoryPeriod): Promise<HistoryPoint[]> {
  const { since } = periodToRange(period);
  const rows = await db
    .select()
    .from(rateSnapshotsTable)
    .where(and(eq(rateSnapshotsTable.symbol, symbol), gte(rateSnapshotsTable.capturedAt, since)))
    .orderBy(asc(rateSnapshotsTable.capturedAt));

  return rows.map((r) => ({ timestamp: r.capturedAt.toISOString(), rate: r.priceSYP }));
}
