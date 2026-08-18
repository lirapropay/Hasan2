import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, userPrefsTable } from "@workspace/db";
import { requireSupabaseAuth } from "../middlewares/requireSupabaseAuth.js";

const router: IRouter = Router();

// ── GET /user/prefs ───────────────────────────────────────────────────────────
router.get("/user/prefs", requireSupabaseAuth, async (req, res): Promise<void> => {
  try {
    const userId = req.supabaseUserId!;
    const rows = await db
      .select()
      .from(userPrefsTable)
      .where(eq(userPrefsTable.userId, userId))
      .limit(1);

    if (rows.length === 0) {
      res.json({
        notificationReadIds: [],
        notificationDismissedIds: [],
        vendorRatings: {},
        notificationPrefs: {},
      });
      return;
    }

    const p = rows[0]!;
    res.json({
      notificationReadIds: JSON.parse(p.notificationReadIds) as number[],
      notificationDismissedIds: JSON.parse(p.notificationDismissedIds) as number[],
      vendorRatings: JSON.parse(p.vendorRatings) as Record<string, string>,
      notificationPrefs: JSON.parse(p.notificationPrefs) as Record<string, boolean>,
    });
  } catch (err) {
    req.log.error({ err }, "GET /user/prefs failed");
    res.status(500).json({ error: "Internal server error" });
  }
});

// ── PATCH /user/prefs ─────────────────────────────────────────────────────────
function isNumberArray(v: unknown): v is number[] {
  return Array.isArray(v) && v.every(x => typeof x === "number");
}

router.patch("/user/prefs", requireSupabaseAuth, async (req, res): Promise<void> => {
  try {
    const userId = req.supabaseUserId!;
    const body = req.body as Record<string, unknown>;

    const addReadIds: number[] | undefined =
      body.addReadIds === undefined ? undefined
      : isNumberArray(body.addReadIds) ? body.addReadIds
      : undefined;

    const addDismissedIds: number[] | undefined =
      body.addDismissedIds === undefined ? undefined
      : isNumberArray(body.addDismissedIds) ? body.addDismissedIds
      : undefined;

    const vendorRating: { businessName: string; vote: "up" | "down" | null } | undefined = (() => {
      const vr = body.vendorRating;
      if (!vr || typeof vr !== "object") return undefined;
      const obj = vr as Record<string, unknown>;
      if (typeof obj.businessName !== "string") return undefined;
      if (obj.vote !== "up" && obj.vote !== "down" && obj.vote !== null) return undefined;
      return { businessName: obj.businessName, vote: obj.vote as "up" | "down" | null };
    })();

    // notificationPrefs: full replacement of category preferences
    const notificationPrefsUpdate: Record<string, boolean> | undefined = (() => {
      const np = body.notificationPrefs;
      if (!np || typeof np !== "object" || Array.isArray(np)) return undefined;
      const obj = np as Record<string, unknown>;
      const result: Record<string, boolean> = {};
      for (const [k, v] of Object.entries(obj)) {
        if (typeof v === "boolean") result[k] = v;
      }
      return result;
    })();

    // Fetch existing prefs
    const rows = await db
      .select()
      .from(userPrefsTable)
      .where(eq(userPrefsTable.userId, userId))
      .limit(1);

    let readIds: number[] = [];
    let dismissedIds: number[] = [];
    let ratings: Record<string, string> = {};
    let notifPrefs: Record<string, boolean> = {};

    if (rows.length > 0) {
      readIds = JSON.parse(rows[0]!.notificationReadIds) as number[];
      dismissedIds = JSON.parse(rows[0]!.notificationDismissedIds) as number[];
      ratings = JSON.parse(rows[0]!.vendorRatings) as Record<string, string>;
      notifPrefs = JSON.parse(rows[0]!.notificationPrefs) as Record<string, boolean>;
    }

    // Merge read IDs (keep last 500)
    if (addReadIds?.length) {
      const merged = [...new Set([...readIds, ...addReadIds])];
      readIds = merged.slice(-500);
    }

    // Merge dismissed IDs (keep last 300)
    if (addDismissedIds?.length) {
      const merged = [...new Set([...dismissedIds, ...addDismissedIds])];
      dismissedIds = merged.slice(-300);
    }

    // Set/remove vendor rating
    if (vendorRating !== undefined) {
      if (vendorRating.vote === null) {
        delete ratings[vendorRating.businessName];
      } else {
        ratings[vendorRating.businessName] = vendorRating.vote;
      }
    }

    // Merge notification prefs (full replace of provided keys)
    if (notificationPrefsUpdate !== undefined) {
      notifPrefs = { ...notifPrefs, ...notificationPrefsUpdate };
    }

    const now = new Date();
    await db
      .insert(userPrefsTable)
      .values({
        userId,
        notificationReadIds: JSON.stringify(readIds),
        notificationDismissedIds: JSON.stringify(dismissedIds),
        vendorRatings: JSON.stringify(ratings),
        notificationPrefs: JSON.stringify(notifPrefs),
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: userPrefsTable.userId,
        set: {
          notificationReadIds: JSON.stringify(readIds),
          notificationDismissedIds: JSON.stringify(dismissedIds),
          vendorRatings: JSON.stringify(ratings),
          notificationPrefs: JSON.stringify(notifPrefs),
          updatedAt: now,
        },
      });

    res.json({ ok: true });
  } catch (err) {
    req.log.error({ err }, "PATCH /user/prefs failed");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
