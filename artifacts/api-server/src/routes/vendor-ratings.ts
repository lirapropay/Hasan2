import { Router, type IRouter } from "express";
import { requireSupabaseAuth } from "../middlewares/requireSupabaseAuth.js";
import { supabaseAdmin } from "../lib/supabase-admin.js";
import { emitNotification } from "../services/notificationService.js";
import { getAdminToken } from "../lib/adminToken.js";

const router: IRouter = Router();

// ── POST /vendor/ratings/:vendorId ────────────────────────────────────────────
// Submit or update a rating for a vendor (upsert by vendor_id+user_id)
router.post("/vendor/ratings/:vendorId", requireSupabaseAuth, async (req, res): Promise<void> => {
  try {
    const userId = req.supabaseUserId!;
    const { vendorId } = req.params;
    const { rating, message } = req.body as { rating: number; message?: string };

    if (!rating || rating < 1 || rating > 5) {
      res.status(400).json({ error: "Rating must be between 1 and 5" });
      return;
    }

    const { data: vendor, error: vendorErr } = await supabaseAdmin!
      .from("vendors")
      .select("id, user_id, business_name")
      .eq("id", vendorId)
      .single();
    if (vendorErr || !vendor) {
      res.status(404).json({ error: "Vendor not found" });
      return;
    }

    const { data: profile } = await supabaseAdmin!
      .from("profiles")
      .select("full_name, username")
      .eq("id", userId)
      .single();
    const p = profile as Record<string, unknown> | null;
    const displayName = (p?.full_name as string) || (p?.username as string) || "مستخدم";

    const { data: ratingRow, error } = await supabaseAdmin!
      .from("vendor_ratings")
      .upsert(
        { vendor_id: vendorId, user_id: userId, rating, message: message || null },
        { onConflict: "vendor_id,user_id" }
      )
      .select("id")
      .single();

    if (error) {
      req.log.error({ error }, "Failed to save rating");
      res.status(500).json({ error: "Failed to save rating" });
      return;
    }

    const v = vendor as Record<string, unknown>;
    try {
      await emitNotification({
        recipientType: "user",
        targetUserId: v.user_id as string,
        type: "rating",
        title: "تقييم جديد",
        body: `قيّمك ${displayName} بـ ${rating} ${rating === 1 ? 'نجمة' : 'نجوم'}`,
        category: "vendors",
        skipDedup: true,
      });
    } catch (notifErr) {
      req.log.warn({ notifErr }, "Rating notification failed (non-fatal)");
    }

    res.json({ success: true, id: (ratingRow as Record<string, unknown>).id });
  } catch (err) {
    req.log.error({ err }, "Failed to submit rating");
    res.status(500).json({ error: "Internal server error" });
  }
});

// ── GET /vendor/ratings/:vendorId ─────────────────────────────────────────────
// Get ratings for a vendor (public)
router.get("/vendor/ratings/:vendorId", async (req, res): Promise<void> => {
  try {
    const { vendorId } = req.params;
    const { data: ratings, error } = await supabaseAdmin!
      .from("vendor_ratings")
      .select("id, user_id, rating, message, created_at")
      .eq("vendor_id", vendorId)
      .order("created_at", { ascending: false });

    if (error) {
      res.status(500).json({ error: "Failed to fetch ratings" });
      return;
    }

    const userIds = (ratings ?? []).map((r: Record<string, unknown>) => r.user_id as string);
    const profileMap = new Map<string, Record<string, unknown>>();
    if (userIds.length > 0) {
      const { data: profiles } = await supabaseAdmin!
        .from("profiles")
        .select("id, full_name, username, avatar_url")
        .in("id", userIds);
      for (const p of (profiles ?? []) as Record<string, unknown>[]) {
        profileMap.set(p.id as string, p);
      }
    }

    const result = (ratings ?? []).map((r: Record<string, unknown>) => {
      const p = profileMap.get(r.user_id as string);
      return {
        id: r.id,
        rating: r.rating,
        message: r.message,
        createdAt: r.created_at,
        userId: r.user_id,
        displayName: (p?.full_name as string) || (p?.username as string) || "مستخدم",
        avatarUrl: (p?.avatar_url as string) || null,
      };
    });

    res.json(result);
  } catch (err) {
    res.status(500).json({ error: "Internal server error" });
    void err;
  }
});

// ── GET /vendor/ratings/:vendorId/my-rating ───────────────────────────────────
// Get the authenticated user's rating for a vendor
router.get("/vendor/ratings/:vendorId/my-rating", requireSupabaseAuth, async (req, res): Promise<void> => {
  try {
    const userId = req.supabaseUserId!;
    const { vendorId } = req.params;
    const { data } = await supabaseAdmin!
      .from("vendor_ratings")
      .select("id, rating, message")
      .eq("vendor_id", vendorId)
      .eq("user_id", userId)
      .maybeSingle();
    res.json(data ?? null);
  } catch (err) {
    res.status(500).json({ error: "Internal server error" });
    void err;
  }
});

// ── POST /vendor/ratings/:ratingId/report ────────────────────────────────────
// Report a rating
router.post("/vendor/ratings/:ratingId/report", requireSupabaseAuth, async (req, res): Promise<void> => {
  try {
    const reporterId = req.supabaseUserId!;
    const { ratingId } = req.params;
    const { reason } = req.body as { reason: string };

    if (!reason) {
      res.status(400).json({ error: "Reason required" });
      return;
    }

    const { error } = await supabaseAdmin!
      .from("vendor_reports")
      .insert({ rating_id: ratingId, reporter_user_id: reporterId, reason });

    if (error) {
      res.status(500).json({ error: "Failed to submit report" });
      return;
    }
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: "Internal server error" });
    void err;
  }
});

// ── GET /admin/vendors/:vendorId/ratings ──────────────────────────────────────
// Admin: view all ratings for a vendor
router.get("/admin/vendors/:vendorId/ratings", async (req, res): Promise<void> => {
  try {
    const adminToken = req.headers["x-admin-token"] as string;
    if (adminToken !== getAdminToken()) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }
    const { vendorId } = req.params;

    // Resolve user_id → vendors.id (admin passes supabaseId which is user_id, not vendor UUID)
    let resolvedVendorId = vendorId;
    const { data: byId } = await supabaseAdmin!.from("vendors").select("id").eq("id", vendorId).maybeSingle();
    if (!byId) {
      const { data: byUserId } = await supabaseAdmin!.from("vendors").select("id").eq("user_id", vendorId).maybeSingle();
      if (byUserId) resolvedVendorId = (byUserId as Record<string, unknown>).id as string;
    }

    const { data: ratings } = await supabaseAdmin!
      .from("vendor_ratings")
      .select("id, user_id, rating, message, created_at")
      .eq("vendor_id", resolvedVendorId)
      .order("created_at", { ascending: false });

    const userIds = (ratings ?? []).map((r: Record<string, unknown>) => r.user_id as string);
    const profileMap = new Map<string, Record<string, unknown>>();
    if (userIds.length > 0) {
      const { data: profiles } = await supabaseAdmin!
        .from("profiles")
        .select("id, full_name, username, avatar_url")
        .in("id", userIds);
      for (const p of (profiles ?? []) as Record<string, unknown>[]) {
        profileMap.set(p.id as string, p);
      }
    }

    const result = (ratings ?? []).map((r: Record<string, unknown>) => {
      const p = profileMap.get(r.user_id as string);
      return {
        id: r.id,
        rating: r.rating,
        message: r.message,
        createdAt: r.created_at,
        userId: r.user_id,
        displayName: (p?.full_name as string) || (p?.username as string) || "مستخدم",
        avatarUrl: (p?.avatar_url as string) || null,
      };
    });

    res.json(result);
  } catch (err) {
    res.status(500).json({ error: "Internal server error" });
    void err;
  }
});

// ── GET /admin/vendors/:vendorId/reports ──────────────────────────────────────
// Admin: view all reports on ratings for a vendor
router.get("/admin/vendors/:vendorId/reports", async (req, res): Promise<void> => {
  try {
    const adminToken = req.headers["x-admin-token"] as string;
    if (adminToken !== getAdminToken()) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }
    const { vendorId } = req.params;

    // Resolve user_id → vendors.id (admin passes supabaseId which is user_id, not vendor UUID)
    let resolvedVendorId = vendorId;
    const { data: byId } = await supabaseAdmin!.from("vendors").select("id").eq("id", vendorId).maybeSingle();
    if (!byId) {
      const { data: byUserId } = await supabaseAdmin!.from("vendors").select("id").eq("user_id", vendorId).maybeSingle();
      if (byUserId) resolvedVendorId = (byUserId as Record<string, unknown>).id as string;
    }

    const { data: ratings } = await supabaseAdmin!
      .from("vendor_ratings")
      .select("id")
      .eq("vendor_id", resolvedVendorId);
    const ratingIds = (ratings ?? []).map((r: Record<string, unknown>) => r.id as string);

    if (ratingIds.length === 0) {
      res.json([]);
      return;
    }

    const { data: reports } = await supabaseAdmin!
      .from("vendor_reports")
      .select("id, rating_id, reporter_user_id, reason, created_at")
      .in("rating_id", ratingIds)
      .order("created_at", { ascending: false });

    res.json(reports ?? []);
  } catch (err) {
    res.status(500).json({ error: "Internal server error" });
    void err;
  }
});

// ── GET /admin/vendors/:vendorId/followers ────────────────────────────────────
// Admin: get full followers list for a vendor
router.get("/admin/vendors/:vendorId/followers", async (req, res): Promise<void> => {
  try {
    const adminToken = req.headers["x-admin-token"] as string;
    if (adminToken !== getAdminToken()) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }
    const { vendorId } = req.params;

    // Resolve user_id → vendors.id (admin passes supabaseId which is user_id)
    let resolvedVendorId = vendorId;
    const { data: byId } = await supabaseAdmin!.from("vendors").select("id").eq("id", vendorId).maybeSingle();
    if (!byId) {
      const { data: byUserId } = await supabaseAdmin!.from("vendors").select("id").eq("user_id", vendorId).maybeSingle();
      if (byUserId) resolvedVendorId = (byUserId as Record<string, unknown>).id as string;
    }

    const { data: followers, error } = await supabaseAdmin!
      .from("vendor_followers")
      .select("id, follower_user_id, follower_display_name, created_at")
      .eq("vendor_id", resolvedVendorId)
      .order("created_at", { ascending: false });
    if (error) { res.status(500).json({ error: "Internal server error" }); return; }
    const followerIds = (followers ?? []).map((f: Record<string, unknown>) => f.follower_user_id as string);
    let profileMap: Map<string, Record<string, unknown>> = new Map();
    if (followerIds.length > 0) {
      const { data: profiles } = await supabaseAdmin!
        .from("profiles")
        .select("id, full_name, username, avatar_url")
        .in("id", followerIds);
      for (const p of (profiles ?? []) as Record<string, unknown>[]) {
        profileMap.set(p.id as string, p);
      }
    }
    const result = (followers ?? []).map((f: Record<string, unknown>) => {
      const p = profileMap.get(f.follower_user_id as string);
      return {
        id: f.id,
        userId: f.follower_user_id,
        displayName: (p?.full_name as string) || (p?.username as string) || (f.follower_display_name as string) || "مستخدم",
        followedAt: f.created_at,
      };
    });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: "Internal server error" });
    void err;
  }
});

// ── GET /admin/vendors/:vendorId/followers-count ──────────────────────────────
// Admin: get followers count for a vendor
router.get("/admin/vendors/:vendorId/followers-count", async (req, res): Promise<void> => {
  try {
    const adminToken = req.headers["x-admin-token"] as string;
    if (adminToken !== getAdminToken()) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }
    const { vendorId } = req.params;

    // Resolve user_id → vendors.id (admin passes supabaseId which is user_id)
    let resolvedVendorId = vendorId;
    const { data: byId } = await supabaseAdmin!.from("vendors").select("id").eq("id", vendorId).maybeSingle();
    if (!byId) {
      const { data: byUserId } = await supabaseAdmin!.from("vendors").select("id").eq("user_id", vendorId).maybeSingle();
      if (byUserId) resolvedVendorId = (byUserId as Record<string, unknown>).id as string;
    }

    const { count, error } = await supabaseAdmin!
      .from("vendor_followers")
      .select("id", { count: "exact", head: true })
      .eq("vendor_id", resolvedVendorId);
    if (error) { res.status(500).json({ error: "Internal server error" }); return; }
    res.json({ count: count ?? 0 });
  } catch (err) {
    res.status(500).json({ error: "Internal server error" });
    void err;
  }
});

// ── GET /vendor/public/:vendorId ──────────────────────────────────────────────
// Public vendor profile (no auth required)
router.get("/vendor/public/:vendorId", async (req, res): Promise<void> => {
  try {
    const { vendorId } = req.params;

    // Try by vendors.id first, then fall back to user_id (for dashboard "view as user" navigation)
    let vendorLookup = await supabaseAdmin!.from("vendors")
      .select("id, user_id, business_name, logo_url, governorate, city, phone, address, is_golden, badge_type, trust_score, created_at")
      .eq("id", vendorId).eq("is_active", true).maybeSingle();
    if (!vendorLookup.data) {
      vendorLookup = await supabaseAdmin!.from("vendors")
        .select("id, user_id, business_name, logo_url, governorate, city, phone, address, is_golden, badge_type, trust_score, created_at")
        .eq("user_id", vendorId).eq("is_active", true).maybeSingle();
    }
    const resolvedVendorId = (vendorLookup.data as Record<string, unknown> | null)?.id as string | undefined;

    if (!vendorLookup.data) {
      res.status(404).json({ error: "Vendor not found or inactive" });
      return;
    }

    // Use the resolved vendors.id for sub-queries (handles both id and user_id input)
    const vid = resolvedVendorId ?? vendorId;

    const [ratingsRes, followersRes, pricesRes] = await Promise.all([
      supabaseAdmin!.from("vendor_ratings").select("rating").eq("vendor_id", vid),
      supabaseAdmin!.from("vendor_followers").select("id", { count: "exact", head: true }).eq("vendor_id", vid),
      supabaseAdmin!.from("vendor_prices").select("id, item_name, category_id, buy_price, sell_price, unit, notes, updated_at, update_frequency")
        .eq("vendor_id", vid).eq("is_active", true).order("updated_at", { ascending: false }),
    ]);

    const vendorRes = vendorLookup;

    const v = vendorRes.data as Record<string, unknown>;
    const ratings = (ratingsRes.data ?? []) as { rating: number }[];
    const avgRating = ratings.length > 0
      ? Math.round((ratings.reduce((s, r) => s + r.rating, 0) / ratings.length) * 10) / 10
      : null;

    res.json({
      id: v.id,
      userId: v.user_id,
      businessName: v.business_name,
      logoUrl: v.logo_url ?? null,
      governorate: v.governorate ?? null,
      city: v.city ?? null,
      phone: v.phone ?? null,
      address: v.address ?? null,
      isGolden: !!(v.is_golden),
      badge_type: (v.badge_type as string) ?? 'none',
      trustScore: ((v.trust_score as number) ?? 5) * 10,
      createdAt: v.created_at,
      avgRating,
      ratingCount: ratings.length,
      followerCount: followersRes.count ?? 0,
      prices: (pricesRes.data ?? [])
        .filter((p: Record<string, unknown>) => {
          const updatedAt = p.updated_at as string | undefined;
          const freq = (p.update_frequency as string) ?? 'daily';
          if (!updatedAt) return true;
          const elapsed = Date.now() - new Date(updatedAt).getTime();
          const expireMs = freq === 'daily' ? 48 * 3_600_000 : freq === 'weekly' ? 7 * 24 * 3_600_000 : 30 * 24 * 3_600_000;
          return elapsed < expireMs;
        })
        .map((p: Record<string, unknown>) => ({
          id: p.id,
          itemName: p.item_name,
          category: p.category_id,
          priceBuy: p.buy_price ?? null,
          priceSell: p.sell_price ?? null,
          unit: p.unit,
          notes: p.notes ?? null,
          updatedAt: p.updated_at,
          updateFrequency: (p.update_frequency as string) ?? 'daily',
        })),
    });
  } catch (err) {
    req.log.error(
      { err, vendorId: req.params.vendorId },
      "vendor_public_load_failed",
    );
    res.status(500).json({ error: "Failed to load vendor" });
  }
});

export default router;
