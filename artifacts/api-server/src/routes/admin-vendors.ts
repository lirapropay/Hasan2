import { Router, type IRouter } from "express";
import { eq, desc } from "drizzle-orm";
import { db, vendorApplicationsTable, vendorPricesTable } from "@workspace/db";
import { supabaseAdmin } from "../lib/supabase-admin.js";
import { emitNotification } from "../services/notificationService.js";
import { getAdminToken } from "../lib/adminToken.js";

const router: IRouter = Router();

function checkAdmin(req: import("express").Request, res: import("express").Response): boolean {
  const token = req.headers["x-admin-token"] as string;
  if (!token || token !== getAdminToken()) { res.status(403).json({ error: "Unauthorized" }); return false; }
  return true;
}

function computeExpiry(updatedAt: string | Date, frequency: string): { isStale: boolean; isExpired: boolean; expiresAt: string } {
  const updated = new Date(updatedAt).getTime();
  const now = Date.now();
  const elapsed = now - updated;
  const h = 3_600_000;
  const staleMs  = frequency === 'daily' ? 24 * h : frequency === 'weekly' ? 5 * 24 * h : 15 * 24 * h;
  const expireMs = frequency === 'daily' ? 48 * h : frequency === 'weekly' ? 7 * 24 * h : 30 * 24 * h;
  return {
    isStale: elapsed >= staleMs && elapsed < expireMs,
    isExpired: elapsed >= expireMs,
    expiresAt: new Date(updated + expireMs).toISOString(),
  };
}

// ── Get vendor prices (admin view) ───────────────────────────────────────────
// Uses supabaseAdmin throughout so that the returned `id` values are the same
// type (string UUID or serial string) that the PATCH/DELETE endpoints receive.
// Mixing Drizzle reads (integer IDs) with Supabase writes caused ID mismatches.
router.get("/admin/vendors/:vendorId/prices", async (req, res): Promise<void> => {
  if (!checkAdmin(req, res)) return;
  try {
    const raw = req.params.vendorId;

    // Resolve to vendor row id in Supabase
    let resolvedId = raw;
    const { data: byId } = await supabaseAdmin!
      .from("vendors").select("id").eq("id", raw).maybeSingle();
    if (!byId) {
      const { data: byUserId } = await supabaseAdmin!
        .from("vendors").select("id").eq("user_id", raw).maybeSingle();
      if (byUserId) resolvedId = (byUserId as Record<string, unknown>).id as string;
    }

    // Fetch prices directly from Supabase so `id` type is consistent with PATCH/DELETE
    const { data: prices, error } = await supabaseAdmin!
      .from("vendor_prices")
      .select("*")
      .eq("vendor_id", resolvedId)
      .order("updated_at", { ascending: false });

    if (error) {
      req.log.error({ error }, "Failed to get vendor prices from Supabase");
      res.status(500).json({ error: "Internal server error" });
      return;
    }

    // Enrich with expiry fields
    const enriched = (prices ?? []).map((p: Record<string, unknown>) => {
      const frequency = (p.update_frequency as string | null) ?? 'daily';
      const updatedAt = (p.updated_at as string) ?? new Date().toISOString();
      const expiry = computeExpiry(updatedAt, frequency);
      return {
        id: p.id,                   // string — keeps type consistent with PATCH/DELETE
        vendorId: p.vendor_id,
        categoryId: p.category_id,
        itemName: p.item_name,
        itemNameEn: p.item_name_en,
        buyPrice: p.buy_price,
        sellPrice: p.sell_price,
        unit: p.unit,
        notes: p.notes,
        governorate: p.governorate,
        city: p.city,
        isActive: p.is_active,
        updateFrequency: frequency,
        updatedAt,
        expiresAt: expiry.expiresAt,
        isExpired: expiry.isExpired,
        isStale: expiry.isStale,
      };
    });

    res.json(enriched);
  } catch (err) {
    req.log.error({ err }, "Failed to get vendor prices");
    res.status(500).json({ error: "Internal server error" });
  }
});

// ── PATCH /admin/prices/:id — toggle isActive ────────────────────────────────
// Uses supabaseAdmin with string ID to avoid Drizzle serial↔UUID type mismatch.
// Do NOT reset updated_at — that would erase the vendor's expiry period.
router.patch("/admin/prices/:id", async (req, res): Promise<void> => {
  if (!checkAdmin(req, res)) return;
  try {
    const id = req.params.id; // keep as string — Supabase handles both serial and UUID
    const { isActive } = req.body as { isActive?: boolean };

    const { data: updated, error } = await supabaseAdmin!
      .from("vendor_prices")
      .update({ is_active: isActive ?? true })
      .eq("id", id)
      .select()
      .single();

    if (error) {
      req.log.error({ error, id }, "Failed to toggle price isActive");
      res.status(500).json({ error: "Internal server error" }); return;
    }

    res.json(updated);
  } catch (err) {
    req.log.error({ err }, "Failed to update price");
    res.status(500).json({ error: "Internal server error" });
  }
});

// ── DELETE /admin/prices/:id ─────────────────────────────────────────────────
// Uses supabaseAdmin with string ID for the same reason as PATCH above.
router.delete("/admin/prices/:id", async (req, res): Promise<void> => {
  if (!checkAdmin(req, res)) return;
  try {
    const id = req.params.id;

    const { error } = await supabaseAdmin!
      .from("vendor_prices")
      .delete()
      .eq("id", id);

    if (error) {
      req.log.error({ error, id }, "Failed to delete price");
      res.status(500).json({ error: "Internal server error" }); return;
    }

    res.status(204).end();
  } catch (err) {
    req.log.error({ err }, "Failed to delete price");
    res.status(500).json({ error: "Internal server error" });
  }
});

// ── Get vendor followers (admin view) ─────────────────────────────────────────
router.get("/admin/vendors/:vendorId/followers", async (req, res): Promise<void> => {
  if (!checkAdmin(req, res)) return;
  try {
    const { supabaseAdmin } = await import("../lib/supabase-admin.js");
    const { vendorId } = req.params;

    // Resolve vendor_id
    let resolvedId = vendorId;
    const { data: byId } = await supabaseAdmin!.from("vendors").select("id").eq("id", vendorId).maybeSingle();
    if (!byId) {
      const { data: byUserId } = await supabaseAdmin!.from("vendors").select("id").eq("user_id", vendorId).maybeSingle();
      if (byUserId) resolvedId = (byUserId as Record<string, unknown>).id as string;
    }

    const { data: followers } = await supabaseAdmin!
      .from("vendor_followers")
      .select("vendor_id, follower_user_id, follower_display_name, created_at")
      .eq("vendor_id", resolvedId)
      .order("created_at", { ascending: false });

    // Get actions (removed/blocked) for this vendor
    const { data: actions } = await supabaseAdmin!
      .from("vendor_follower_actions")
      .select("follower_user_id, action, created_at, updated_at")
      .eq("vendor_id", resolvedId);

    const actionMap = new Map<string, { action: string; updatedAt: string }>();
    for (const a of (actions ?? [])) {
      const row = a as Record<string, unknown>;
      actionMap.set(row.follower_user_id as string, {
        action: row.action as string,
        updatedAt: (row.updated_at ?? row.created_at) as string,
      });
    }

    // Build result from vendor_followers
    const followerUserIds = new Set<string>();
    const result: { id: string; userId: string; displayName: string; followedAt: string; status: string }[] = [];

    for (const f of (followers ?? [])) {
      const row = f as Record<string, unknown>;
      const userId = row.follower_user_id as string;
      followerUserIds.add(userId);
      const act = actionMap.get(userId);
      result.push({
        id: userId,
        userId,
        displayName: (row.follower_display_name as string) || "مستخدم",
        followedAt: row.created_at as string,
        status: act?.action ?? "active",
      });
    }

    // Include blocked users who were removed from vendor_followers
    const onlyInActions = (actions ?? []).filter(a => {
      const row = a as Record<string, unknown>;
      return !followerUserIds.has(row.follower_user_id as string);
    });
    if (onlyInActions.length > 0) {
      const userIds = onlyInActions.map(a => (a as Record<string, unknown>).follower_user_id as string);
      const { data: profiles } = await supabaseAdmin!
        .from("profiles")
        .select("id, full_name, email")
        .in("id", userIds);
      const profileMap = new Map<string, { full_name?: string; email?: string }>();
      for (const p of (profiles ?? [])) {
        const pr = p as Record<string, unknown>;
        profileMap.set(pr.id as string, { full_name: pr.full_name as string, email: pr.email as string });
      }
      for (const a of onlyInActions) {
        const row = a as Record<string, unknown>;
        const userId = row.follower_user_id as string;
        const prof = profileMap.get(userId);
        const displayName = prof?.full_name || (prof?.email ? (prof.email as string).split("@")[0] : "مستخدم");
        const act = actionMap.get(userId);
        result.push({
          id: userId,
          userId,
          displayName,
          followedAt: act?.updatedAt ?? (row.created_at as string),
          status: act?.action ?? "removed",
        });
      }
    }

    res.json(result);
  } catch (err) {
    req.log.error({ err }, "Failed to get vendor followers");
    res.status(500).json({ error: "Internal server error" });
  }
});

// ── Get vendor followers count ─────────────────────────────────────────────────
router.get("/admin/vendors/:vendorId/followers-count", async (req, res): Promise<void> => {
  if (!checkAdmin(req, res)) return;
  try {
    const { supabaseAdmin } = await import("../lib/supabase-admin.js");
    const { vendorId } = req.params;

    let resolvedId = vendorId;
    const { data: byId } = await supabaseAdmin!.from("vendors").select("id").eq("id", vendorId).maybeSingle();
    if (!byId) {
      const { data: byUserId } = await supabaseAdmin!.from("vendors").select("id").eq("user_id", vendorId).maybeSingle();
      if (byUserId) resolvedId = (byUserId as Record<string, unknown>).id as string;
    }

    const { count } = await supabaseAdmin!
      .from("vendor_followers")
      .select("*", { count: "exact", head: true })
      .eq("vendor_id", resolvedId);

    res.json({ count: count ?? 0 });
  } catch (err) {
    req.log.error({ err }, "Failed to get followers count");
    res.status(500).json({ error: "Internal server error" });
  }
});

// ── POST /admin/vendors/:vendorId/follower-actions — remove or block follower ─
router.post("/admin/vendors/:vendorId/follower-actions", async (req, res): Promise<void> => {
  if (!checkAdmin(req, res)) return;
  try {
    const { supabaseAdmin } = await import("../lib/supabase-admin.js");
    const { vendorId } = req.params;
    const { userId, action } = req.body as { userId: string; action: "removed" | "blocked" };

    if (!userId || !["removed", "blocked"].includes(action)) {
      res.status(400).json({ error: "Invalid parameters" }); return;
    }

    // Resolve vendor_id
    let resolvedId = vendorId;
    const { data: byId } = await supabaseAdmin!.from("vendors").select("id").eq("id", vendorId).maybeSingle();
    if (!byId) {
      const { data: byUserId } = await supabaseAdmin!.from("vendors").select("id").eq("user_id", vendorId).maybeSingle();
      if (byUserId) resolvedId = (byUserId as Record<string, unknown>).id as string;
    }

    // Upsert the action
    await supabaseAdmin!
      .from("vendor_follower_actions")
      .upsert(
        { vendor_id: resolvedId, follower_user_id: userId, action, updated_at: new Date().toISOString() },
        { onConflict: "vendor_id,follower_user_id" }
      );

    // If blocked, also remove from vendor_followers
    if (action === "blocked") {
      await supabaseAdmin!
        .from("vendor_followers")
        .delete()
        .eq("vendor_id", resolvedId)
        .eq("follower_user_id", userId);
    }

    res.json({ success: true });
  } catch (err) {
    req.log.error({ err }, "Failed to apply follower action");
    res.status(500).json({ error: "Internal server error" });
  }
});

// ── DELETE /admin/vendors/:vendorId/follower-actions/:userId — restore follower
router.delete("/admin/vendors/:vendorId/follower-actions/:userId", async (req, res): Promise<void> => {
  if (!checkAdmin(req, res)) return;
  try {
    const { supabaseAdmin } = await import("../lib/supabase-admin.js");
    const { vendorId, userId } = req.params;

    let resolvedId = vendorId;
    const { data: byId } = await supabaseAdmin!.from("vendors").select("id").eq("id", vendorId).maybeSingle();
    if (!byId) {
      const { data: byUserId } = await supabaseAdmin!.from("vendors").select("id").eq("user_id", vendorId).maybeSingle();
      if (byUserId) resolvedId = (byUserId as Record<string, unknown>).id as string;
    }

    await supabaseAdmin!
      .from("vendor_follower_actions")
      .delete()
      .eq("vendor_id", resolvedId)
      .eq("follower_user_id", userId);

    // Re-add to vendor_followers to restore the follow relationship
    await supabaseAdmin!
      .from("vendor_followers")
      .upsert(
        { vendor_id: resolvedId, follower_user_id: userId, followed_at: new Date().toISOString() },
        { onConflict: "vendor_id,follower_user_id" }
      );

    res.json({ success: true });
  } catch (err) {
    req.log.error({ err }, "Failed to restore follower");
    res.status(500).json({ error: "Internal server error" });
  }
});

// ── List all applications ─────────────────────────────────────────────────────
router.get("/admin/vendor-applications", async (req, res): Promise<void> => {
  if (!checkAdmin(req, res)) return;
  try {
    const apps = await db.select().from(vendorApplicationsTable).orderBy(desc(vendorApplicationsTable.createdAt));
    res.json(apps);
  } catch (err) {
    req.log.error({ err }, "Failed to list applications");
    res.status(500).json({ error: "Internal server error" });
  }
});

// ── Update application status ─────────────────────────────────────────────────
router.patch("/admin/vendor-applications/:id", async (req, res): Promise<void> => {
  if (!checkAdmin(req, res)) return;
  try {
    const { id } = req.params as { id: string };
    const body = req.body as {
      status: string; adminNotes?: string; reject_reason?: string;
      notifyWalletId?: string; notifyTitle?: string; notifyBody?: string; notifyType?: string; notifyCategory?: string;
    };
    const notes = body.adminNotes ?? body.reject_reason ?? null;
    const [updated] = await db.update(vendorApplicationsTable)
      .set({ status: body.status as "pending" | "approved" | "rejected", rejectReason: notes, reviewedAt: new Date() })
      .where(eq(vendorApplicationsTable.id, id))
      .returning();
    res.json(updated);
    if (body.notifyWalletId && body.notifyTitle && body.notifyBody) {
      void emitNotification({
        title: body.notifyTitle,
        body: body.notifyBody,
        type: (body.notifyType ?? "info") as "info" | "success" | "warning" | "error",
        icon: "bell",
        recipientType: "user",
        targetUserId: body.notifyWalletId,
        actionUrl: "/app/profile",
        category: body.notifyCategory ?? "vendors",
        skipDedup: true,
      });
    }
  } catch (err) {
    req.log.error({ err }, "Failed to update application");
    res.status(500).json({ error: "Internal server error" });
  }
});

// ── Delete vendor application ──────────────────────────────────────────────────
router.delete("/admin/vendor-applications/:id", async (req, res): Promise<void> => {
  if (!checkAdmin(req, res)) return;
  try {
    const { id } = req.params as { id: string };
    await db.delete(vendorApplicationsTable).where(eq(vendorApplicationsTable.id, id));
    res.json({ success: true });
  } catch (err) {
    req.log.error({ err }, "Failed to delete application");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
