import { Router, type IRouter } from "express";
import { requireSupabaseAuth } from "../middlewares/requireSupabaseAuth.js";
import { supabaseAdmin } from "../lib/supabase-admin.js";
import { emitNotification } from "../services/notificationService.js";

const router: IRouter = Router();

// ── Helper: resolve display name from the Supabase `profiles` table ──────────
// NOTE: profile data (first/last name, etc.) is written by supabase-profile.ts
// PUT /profile into the `profiles` table — NOT the Drizzle `users` table, which
// is dead/unused for this data. Always read names from `profiles`.
async function resolveFollowerName(supabaseUserId: string): Promise<string> {
  const { data } = await supabaseAdmin!
    .from("profiles")
    .select("first_name, last_name")
    .eq("id", supabaseUserId)
    .maybeSingle();
  return [data?.first_name, data?.last_name].filter(Boolean).join(" ") || "";
}

// ── POST /vendor/follow/:vendorId ─────────────────────────────────────────────
router.post("/vendor/follow/:vendorId", requireSupabaseAuth, async (req, res): Promise<void> => {
  try {
    const followerUserId = req.supabaseUserId!;
    const { vendorId } = req.params;

    // Get vendor — try by vendors.id first, then by user_id
    let { data: vendor, error: vendorErr } = await supabaseAdmin!
      .from("vendors").select("id, user_id, business_name").eq("id", vendorId).maybeSingle();
    if (!vendor) {
      const fallback = await supabaseAdmin!
        .from("vendors").select("id, user_id, business_name").eq("user_id", vendorId).maybeSingle();
      vendor = fallback.data;
      vendorErr = fallback.error;
    }
    if (vendorErr || !vendor) { res.status(404).json({ error: "Vendor not found" }); return; }

    // Prevent following yourself
    if ((vendor as Record<string, unknown>).user_id === followerUserId) {
      res.status(400).json({ error: "Cannot follow yourself" }); return;
    }

    // Resolve follower's display name from the users table (source of truth)
    const followerName = await resolveFollowerName(followerUserId);
    req.log.info({ followerUserId, followerName }, "Resolved follower name from profiles table");

    // Server-side enforcement: require a completed name before allowing a follow,
    // even if the client-side gate was bypassed (stale bundle, direct API call, etc.)
    if (!followerName) {
      res.status(412).json({ error: "PROFILE_INCOMPLETE", message: "يجب إكمال الملف الشخصي قبل المتابعة" });
      return;
    }

    const resolvedVendorId = (vendor as Record<string, unknown>).id as string;

    // Check if blocked
    const { data: blockAction } = await supabaseAdmin!
      .from("vendor_follower_actions")
      .select("action")
      .eq("vendor_id", resolvedVendorId)
      .eq("follower_user_id", followerUserId)
      .eq("action", "blocked")
      .maybeSingle();
    if (blockAction) { res.status(403).json({ error: "Blocked" }); return; }

    // Upsert follow row — refresh display name every time
    const { error: insertErr } = await supabaseAdmin!
      .from("vendor_followers")
      .upsert(
        { vendor_id: resolvedVendorId, follower_user_id: followerUserId, follower_display_name: followerName },
        { onConflict: "vendor_id,follower_user_id", ignoreDuplicates: false }
      );
    if (insertErr) {
      req.log.error({ insertErr }, "Failed to insert vendor follow");
      res.status(500).json({ error: "Internal server error" }); return;
    }

    // Send follow notification
    const vendorAuthUserId = (vendor as Record<string, unknown>).user_id as string;
    const notifBody = followerName ? `تابعك ${followerName}` : "تابعك مستخدم جديد";
    try {
      await emitNotification({
        recipientType: "user",
        targetUserId: vendorAuthUserId,
        type: "follow",
        title: "متابع جديد",
        body: notifBody,
        category: "vendors",
        skipDedup: true,
      });
    } catch (notifErr) {
      req.log.warn({ notifErr }, "Follow notification failed (non-fatal)");
    }

    res.json({ following: true });
  } catch (err) {
    req.log.error({ err }, "Failed to follow vendor");
    res.status(500).json({ error: "Internal server error" });
  }
});

// ── DELETE /vendor/follow/:vendorId ───────────────────────────────────────────
router.delete("/vendor/follow/:vendorId", requireSupabaseAuth, async (req, res): Promise<void> => {
  try {
    const followerUserId = req.supabaseUserId!;
    const { vendorId } = req.params;

    let resolvedId = vendorId;
    const { data: byId } = await supabaseAdmin!
      .from("vendor_followers").select("vendor_id")
      .eq("vendor_id", vendorId).eq("follower_user_id", followerUserId).maybeSingle();
    if (!byId) {
      const { data: v } = await supabaseAdmin!.from("vendors").select("id").eq("user_id", vendorId).maybeSingle();
      if (v) resolvedId = (v as Record<string, unknown>).id as string;
    }

    await supabaseAdmin!
      .from("vendor_followers").delete()
      .eq("vendor_id", resolvedId).eq("follower_user_id", followerUserId);

    res.json({ following: false });
  } catch (err) {
    req.log.error({ err }, "Failed to unfollow vendor");
    res.status(500).json({ error: "Internal server error" });
  }
});

// ── GET /vendor/follow/:vendorId/status ───────────────────────────────────────
router.get("/vendor/follow/:vendorId/status", requireSupabaseAuth, async (req, res): Promise<void> => {
  try {
    const followerUserId = req.supabaseUserId!;
    const { vendorId } = req.params;

    let { data } = await supabaseAdmin!
      .from("vendor_followers").select("id")
      .eq("vendor_id", vendorId).eq("follower_user_id", followerUserId).maybeSingle();
    if (!data) {
      const { data: v } = await supabaseAdmin!.from("vendors").select("id").eq("user_id", vendorId).maybeSingle();
      if (v) {
        const resolved = (v as Record<string, unknown>).id as string;
        ({ data } = await supabaseAdmin!.from("vendor_followers").select("id")
          .eq("vendor_id", resolved).eq("follower_user_id", followerUserId).maybeSingle());
      }
    }

    res.json({ following: !!data });
  } catch (err) {
    req.log.error({ err }, "Failed to get follow status");
    res.status(500).json({ error: "Internal server error" });
  }
});

// ── GET /vendor/my-followers ──────────────────────────────────────────────────
router.get("/vendor/my-followers", requireSupabaseAuth, async (req, res): Promise<void> => {
  try {
    const userId = req.supabaseUserId!;

    const { data: vendor } = await supabaseAdmin!
      .from("vendors").select("id").eq("user_id", userId).single();
    if (!vendor) { res.status(403).json({ error: "Vendor not found" }); return; }
    const vendorDbId = (vendor as Record<string, unknown>).id as string;

    const { data: followers, error } = await supabaseAdmin!
      .from("vendor_followers")
      .select("id, follower_user_id, follower_display_name, created_at")
      .eq("vendor_id", vendorDbId)
      .order("created_at", { ascending: false });
    if (error) { res.status(500).json({ error: "Internal server error" }); return; }

    const followerIds = (followers ?? []).map((f: Record<string, unknown>) => f.follower_user_id as string);

    // ── Name + avatar + verification from Supabase `profiles` table ─────────
    // (source of truth — written by supabase-profile.ts PUT /profile)
    let profileMap = new Map<string, { firstName: string | null; lastName: string | null; avatarUrl: string | null; isVerified: boolean }>();
    if (followerIds.length > 0) {
      const { data: profData } = await supabaseAdmin!
        .from("profiles")
        .select("id, first_name, last_name, avatar_url, is_verified")
        .in("id", followerIds);
      profileMap = new Map(
        (profData ?? []).map((p: Record<string, unknown>) => [
          p.id as string,
          {
            firstName: (p.first_name as string) ?? null,
            lastName: (p.last_name as string) ?? null,
            avatarUrl: (p.avatar_url as string) ?? null,
            isVerified: !!p.is_verified,
          },
        ])
      );
    }

    const result = (followers ?? []).map((f: Record<string, unknown>) => {
      const uid = f.follower_user_id as string;
      const p = profileMap.get(uid);
      const nameFromParts = [p?.firstName, p?.lastName].filter(Boolean).join(" ");
      // Fall back to stored name only if it doesn't look like an email
      const storedName = (f.follower_display_name as string) ?? "";
      const cleanStored = storedName.includes("@") ? "" : storedName;
      return {
        id: f.id,
        userId: uid,
        displayName: nameFromParts || cleanStored || "مستخدم",
        avatarUrl: p?.avatarUrl ?? null,
        isVerified: !!p?.isVerified,
        followedAt: f.created_at,
      };
    });

    res.json(result);
  } catch (err) {
    req.log.error({ err }, "Failed to get followers");
    res.status(500).json({ error: "Internal server error" });
  }
});

// ── GET /vendor/my-followings ─────────────────────────────────────────────────
router.get("/vendor/my-followings", requireSupabaseAuth, async (req, res): Promise<void> => {
  try {
    const userId = req.supabaseUserId!;

    const { data: followings, error } = await supabaseAdmin!
      .from("vendor_followers")
      .select("vendor_id, created_at")
      .eq("follower_user_id", userId)
      .order("created_at", { ascending: false });

    if (error) {
      req.log.error({ error, userId }, "Failed to fetch my-followings");
      res.status(500).json({ error: "Internal server error" }); return;
    }
    if (!followings || followings.length === 0) { res.json([]); return; }

    const vendorIds = (followings as Record<string, unknown>[]).map(f => f.vendor_id as string);

    const vendorMap = new Map<string, Record<string, unknown>>();

    // Try by vendors.id first
    const { data: vendorsById } = await supabaseAdmin!
      .from("vendors")
      .select("id, business_name, category_ids, logo_url, governorate, is_golden, badge_type")
      .in("id", vendorIds);
    for (const v of (vendorsById ?? []) as Record<string, unknown>[]) {
      vendorMap.set(v.id as string, v);
    }

    // Fallback by user_id for legacy entries
    const missingIds = vendorIds.filter(id => !vendorMap.has(id));
    if (missingIds.length > 0) {
      const { data: vendorsByUserId } = await supabaseAdmin!
        .from("vendors")
        .select("id, user_id, business_name, category_ids, logo_url, governorate, is_golden, badge_type")
        .in("user_id", missingIds);
      for (const v of (vendorsByUserId ?? []) as Record<string, unknown>[]) {
        vendorMap.set(v.user_id as string, v);
        vendorMap.set(v.id as string, v);
      }
    }

    const result = (followings as Record<string, unknown>[]).map(f => {
      const v = vendorMap.get(f.vendor_id as string);
      return {
        vendorId: f.vendor_id,
        businessName: (v?.business_name as string) || null,
        category: (Array.isArray(v?.category_ids) && (v.category_ids as string[]).length > 0
          ? (v.category_ids as string[])[0]
          : (v?.category as string)) ?? "",
        logoUrl: (v?.logo_url as string) ?? null,
        governorate: (v?.governorate as string) ?? null,
        isGolden: !!(v?.is_golden),
        badge_type: (v?.badge_type as string) ?? "none",
        followedAt: f.created_at,
      };
    }).filter(r => r.businessName !== null)
      .map(r => ({ ...r, businessName: r.businessName! }));

    res.setHeader("Cache-Control", "no-store");
    res.json(result);
  } catch (err) {
    req.log.error({ err }, "Failed to get user followings");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
