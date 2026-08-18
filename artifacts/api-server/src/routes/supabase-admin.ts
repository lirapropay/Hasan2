import { Router, type Request, type Response } from "express";
import { readFileSync, writeFileSync, existsSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import { supabaseAdmin } from "../lib/supabase-admin.js";
import { getAllOverrides, setOverride, deleteOverride, clearAllOverrides } from "../services/rateOverridesService.js";
import { resolveAdminActor } from "../lib/resolveAdminActor.js";
import { incrementVisit, getVisitStats } from "../services/visitService.js";
import { getAllSessions } from "../services/sessionService.js";
import { db, usersTable, pushSubscriptionsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { broadcastSSE, emitNotification } from "../services/notificationService.js";
import { logger } from "../lib/logger.js";
import { getAdminToken } from "../lib/adminToken.js";

// ─── Auto Notification Templates ─────────────────────────────────────────────

export interface AutoNotifTemplates {
  accountRestrict:           { title: string; body: string };
  accountUnrestrict:         { title: string; body: string };
  accountSuspend:            { title: string; body: string };
  accountRestore:            { title: string; body: string };
  verifyRequestApproved:     { title: string; body: string };
  verifyRequestRejected:     { title: string; body: string };
  supportReply:              { title: string; body: string };
}

export const DEFAULT_AUTO_TEMPLATES: AutoNotifTemplates = {
  accountRestrict: {
    title: "تم تقييد حسابك لمدة {days} يوم",
    body: "تم تقييد حسابك على منصة LiraPro مؤقتاً لمدة {days} يوماً. {reason}للاستفسار تواصل مع الدعم.",
  },
  accountUnrestrict: {
    title: "تم رفع التقييد عن حسابك ✓",
    body: "تم رفع التقييد عن حسابك على منصة LiraPro. يمكنك الآن استخدام جميع مزايا المنصة بشكل طبيعي.",
  },
  accountSuspend: {
    title: "تم تعليق حسابك",
    body: "تم تعليق حسابك على منصة LiraPro. {reason}تواصل مع فريق الدعم للمزيد من المعلومات.",
  },
  accountRestore: {
    title: "تم استرجاع حسابك ✓",
    body: "تم استرجاع حسابك على منصة LiraPro بنجاح. يمكنك الآن تسجيل الدخول واستخدام جميع الخدمات.",
  },
  verifyRequestApproved: {
    title: "تم قبول طلب التحقق ✓",
    body: "تهانينا! تم التحقق من هويتك بنجاح.",
  },
  verifyRequestRejected: {
    title: "تم رفض طلب التحقق",
    body: "تم رفض طلب التحقق. يرجى مراجعة البيانات وإعادة المحاولة.",
  },
  supportReply: {
    title: "رد جديد من فريق الدعم",
    body: "لديك رد جديد من فريق دعم LiraPro على محادثتك. اضغط للاطلاع على الرد.",
  },
};

let autoTemplatesCache: AutoNotifTemplates | null = null;

export async function getAutoNotifTemplates(): Promise<AutoNotifTemplates> {
  if (autoTemplatesCache) return autoTemplatesCache;
  try {
    const { data } = await supabaseAdmin!
      .from("app_settings")
      .select("value_json")
      .eq("key", "auto_notif_templates")
      .single();
    autoTemplatesCache = data?.value_json
      ? { ...DEFAULT_AUTO_TEMPLATES, ...(data.value_json as Partial<AutoNotifTemplates>) }
      : DEFAULT_AUTO_TEMPLATES;
  } catch (err) {
    logger.warn({ err }, "auto_notif_templates_db_fetch_failed");
    autoTemplatesCache = DEFAULT_AUTO_TEMPLATES;
  }
  return autoTemplatesCache;
}

function invalidateAutoTemplatesCache(): void {
  autoTemplatesCache = null;
}

/** Replace {key} placeholders in a template string */
function interpolate(template: string, vars: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => vars[key] ?? "");
}

const router = Router();

function verifyAdmin(req: Request, res: Response): boolean {
  const token = req.headers["x-admin-token"];
  if (token !== getAdminToken()) {
    res.status(401).json({ error: "Unauthorized" });
    return false;
  }
  return true;
}

// ── Visit Tracking (public) ──────────────────────────────────────────────────
router.post("/visit", (_req, res): void => {
  const stats = incrementVisit();
  res.json(stats);
});

// ── Stats ────────────────────────────────────────────────────────────────────
router.get("/admin/stats", async (req, res): Promise<void> => {
  if (!verifyAdmin(req, res)) return;
  try {
    const [{ data: profiles }, { data: bans }, { count: vendorCount }] = await Promise.all([
      supabaseAdmin!.from("profiles").select("id, role"),
      supabaseAdmin!.from("bans").select("user_id, banned"),
      supabaseAdmin!.from("vendors").select("*", { count: "exact", head: true }),
    ]);
    const visits = getVisitStats();

    const allProfiles = profiles ?? [];
    const allBans = bans ?? [];
    // Use vendors table as the authoritative source for vendor count (profiles.role can be stale)
    const activeVendors = vendorCount ?? 0;

    res.json({
      totalUsers: allProfiles.length,
      privateUsers: Math.max(0, allProfiles.length - activeVendors),
      providers: activeVendors,
      bannedUsers: allBans.filter(b => b.banned).length,
      totalVisits: visits.total,
      todayVisits: visits.today,
      lastUpdated: new Date().toISOString(),
    });
  } catch (err) {
    req.log.error({ err }, "admin_stats_fetch_failed");
    res.status(500).json({ error: "Failed to load stats" });
  }
});

// ── Users (admin) ─────────────────────────────────────────────────────────────
router.get("/admin/users", async (req, res): Promise<void> => {
  if (!verifyAdmin(req, res)) return;
  try {
    // Fetch profiles and bans as separate queries then join manually.
    // The PostgREST embed `bans(*)` is unreliable when the FK is on the child
    // table (bans.user_id → profiles.id) — the embed returns empty arrays.
    const [{ data: profiles }, { data: bansRows }, allSessions, pushRows, { data: vendorRows }] = await Promise.all([
      supabaseAdmin!.from("profiles").select("*").order("created_at", { ascending: false }),
      supabaseAdmin!.from("bans").select("*"),
      getAllSessions(),
      db.select({ userId: pushSubscriptionsTable.userId }).from(pushSubscriptionsTable),
      supabaseAdmin!.from("vendors").select("user_id"),
    ]);
    const pushUserIdSet = new Set(pushRows.map(r => r.userId));
    // Active vendor user IDs — the authoritative source of truth for vendor status.
    // profiles.role / account_type can become stale if a vendor was deleted without a user_id link.
    const activeVendorUserIds = new Set<string>(
      (vendorRows ?? [])
        .map((v: Record<string, unknown>) => v.user_id)
        .filter((id): id is string => typeof id === "string" && id.length > 0),
    );

    // Build userId → ban record map
    type BanRow = Record<string, unknown>;
    const bansMap = new Map<string, BanRow>();
    for (const b of (bansRows ?? []) as BanRow[]) {
      if (typeof b.user_id === "string") bansMap.set(b.user_id, b);
    }

    const mapped = (profiles ?? []).map((p: Record<string, unknown>) => {
      const ban = bansMap.get(p.id as string) ?? null;
      const now = new Date();
      const restrictedUntilStr = typeof ban?.restricted_until === "string" ? ban.restricted_until : null;
      const isRestricted = !!(ban?.restricted && restrictedUntilStr && new Date(restrictedUntilStr) > now);
      const session = allSessions[p.id as string] ?? null;
      return {
        id: p.id,
        walletId: p.id,
        supabaseId: p.id,
        email: p.email,
        fullName: [p.first_name, p.last_name].filter(Boolean).join(" ") || undefined,
        firstName: p.first_name ?? null,
        lastName: p.last_name ?? null,
        fatherName: p.father_name ?? null,
        phone: p.phone ?? null,
        // province = governorate (UI uses "province" field name)
        province: p.governorate ?? null,
        governorate: p.governorate ?? null,
        city: p.city ?? null,
        address: p.address ?? null,
        gender: p.gender ?? null,
        dob: p.birth_date ?? null,
        role: p.role ?? "user",
        // isVendor: true if user has a vendors table entry (regardless of account_type).
        // Used by frontend for the "تاجر" label — separate from accountType (badge).
        isVendor: activeVendorUserIds.has(p.id as string),
        // accountType: requires BOTH vendor record AND admin approval (account_type='provider').
        // Revoking verification only sets account_type='personal', leaving isVendor=true.
        accountType: (activeVendorUserIds.has(p.id as string) && p.account_type === "provider") ? "provider" : "private",
        profileCompleted: p.profile_completed ?? false,
        registeredAt: p.created_at,
        lastSeen: p.updated_at ?? null,
        banned: ban?.banned ?? false,
        banReason: ban?.ban_reason ?? null,
        bannedAt: ban?.banned_at ?? null,
        restricted: isRestricted,
        restrictedUntil: isRestricted ? ban?.restricted_until : null,
        restrictReason: isRestricted ? ban?.restrict_reason : null,
        softDeleted: ban?.soft_deleted ?? false,
        deletedAt: (ban?.soft_deleted || ban?.permanently_deleted) ? (ban?.deleted_at ?? null) : null,
        permanentlyDeleted: ban?.permanently_deleted ?? false,
        permanentlyDeletedAt: ban?.permanently_deleted_at ?? null,
        profilePhoto: (p.avatar_url ?? null) as string | null,
        lastIp: session?.ip ?? null,
        lastDevice: session?.deviceName ?? null,
        lastBrowser: session?.browser ?? null,
        lastOs: session?.os ?? null,
        lastSeenVia: session?.lastSeenAt ?? null,
        hasPushSubscription: pushUserIdSet.has(p.id as string),
      };
    });

    res.json(mapped);
  } catch (err) {
    req.log.error({ err }, "admin_users_fetch_failed");
    res.status(500).json({ error: "Failed to load users" });
  }
});

// ── Update user profile (admin) ───────────────────────────────────────────────
router.patch("/admin/users/:userId", async (req, res): Promise<void> => {
  if (!verifyAdmin(req, res)) return;
  const { userId } = req.params;
  const body = req.body as Record<string, string | undefined>;

  // Accept both camelCase (from UI) and snake_case
  const updates: Record<string, unknown> = {};

  const firstName  = body.firstName  ?? (body.fullName ? body.fullName.split(" ")[0] : undefined);
  const lastName   = body.lastName   ?? (body.fullName ? body.fullName.split(" ").slice(1).join(" ") : undefined);

  if (body.fullName !== undefined) {
    const parts = body.fullName.trim().split(/\s+/);
    updates.first_name = parts[0] ?? null;
    updates.last_name  = parts.slice(1).join(" ") || null;
  }
  if (firstName  !== undefined) updates.first_name  = firstName || null;
  if (lastName   !== undefined) updates.last_name   = lastName  || null;
  if (body.fatherName !== undefined) updates.father_name  = body.fatherName  || null;
  if (body.phone      !== undefined) updates.phone         = body.phone       || null;
  if (body.email      !== undefined) updates.email         = body.email       || null;
  if (body.gender     !== undefined) updates.gender        = body.gender      || null;
  if (body.dob        !== undefined) updates.birth_date    = body.dob         || null;
  if (body.province   !== undefined) updates.governorate   = body.province    || null;
  if (body.governorate!== undefined) updates.governorate   = body.governorate || null;
  if (body.city       !== undefined) updates.city          = body.city        || null;
  if (body.address    !== undefined) updates.address       = body.address     || null;

  // Accept accountType / role from admin (for golden badge toggle)
  if (body.accountType !== undefined) updates.account_type = body.accountType;
  if (body.role       !== undefined) updates.role          = body.role;

  if (Object.keys(updates).length === 0) {
    res.status(400).json({ error: "No fields to update" });
    return;
  }

  updates.updated_at = new Date().toISOString();

  try {
    const { error } = await supabaseAdmin!
      .from("profiles")
      .update(updates)
      .eq("id", userId);

    if (error) {
      req.log.error({ err: error, userId }, "admin_patch_user_failed");
      res.status(500).json({ error: "Failed to update user", detail: error.message });
      return;
    }
  } catch (err) {
    req.log.error({ err, userId }, "admin_patch_user_failed");
    res.status(500).json({ error: "Failed to update user" });
    return;
  }

  res.json({ success: true });

  // Notify the user's device to refresh their profile immediately
  // so badge changes (golden/blue) appear without waiting for polling
  if (body.accountType !== undefined || body.role !== undefined) {
    broadcastSSE("profile_updated", { userId }, userId);
  }
  // Emit targeted notification server-side if requested
  if (body.notifyTitle && body.notifyBody && userId) {
    void emitNotification({
      title: body.notifyTitle,
      body: body.notifyBody,
      type: (body.notifyType ?? "info") as "info" | "success" | "warning" | "error",
      icon: "bell",
      recipientType: "user",
      targetUserId: userId,
      actionUrl: "/app/profile",
      category: body.notifyCategory ?? "account",
      skipDedup: true,
    });
  }
});

// ── Ban / Unban / Restrict ───────────────────────────────────────────────────
router.post("/admin/users/:userId/ban", async (req, res): Promise<void> => {
  if (!verifyAdmin(req, res)) return;
  const { reason } = req.body as { reason?: string };
  const userId = req.params.userId;
  try {
    const { error } = await supabaseAdmin!.from("bans").upsert({
      user_id: userId,
      banned: true,
      ban_reason: reason ?? "",
      banned_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }, { onConflict: "user_id" });
    if (error) {
      req.log.error({ err: error, userId }, "admin_ban_failed");
      res.status(500).json({ error: "Failed to ban user" });
      return;
    }
    res.json({ success: true });
  } catch (err) {
    req.log.error({ err, userId }, "admin_ban_failed");
    res.status(500).json({ error: "Failed to ban user" });
  }
});

router.post("/admin/users/:userId/unban", async (req, res): Promise<void> => {
  if (!verifyAdmin(req, res)) return;
  const userId = req.params.userId;
  try {
    const { error } = await supabaseAdmin!.from("bans").upsert(
      { user_id: userId, banned: false, ban_reason: "", updated_at: new Date().toISOString() },
      { onConflict: "user_id" }
    );
    if (error) {
      req.log.error({ err: error, userId }, "admin_unban_failed");
      res.status(500).json({ error: "Failed to unban user" });
      return;
    }
    res.json({ success: true });
  } catch (err) {
    req.log.error({ err, userId }, "admin_unban_failed");
    res.status(500).json({ error: "Failed to unban user" });
  }
});

// ── Auto Notification Templates endpoints ─────────────────────────────────────

router.get("/admin/auto-notif-templates", async (req, res): Promise<void> => {
  if (!verifyAdmin(req, res)) return;
  const tpl = await getAutoNotifTemplates();
  res.json(tpl);
});

router.put("/admin/auto-notif-templates", async (req, res): Promise<void> => {
  if (!verifyAdmin(req, res)) return;
  const body = req.body as Partial<AutoNotifTemplates>;
  const merged: AutoNotifTemplates = { ...DEFAULT_AUTO_TEMPLATES, ...body };
  try {
    await supabaseAdmin!.from("app_settings").upsert(
      { key: "auto_notif_templates", value_json: merged, updated_at: new Date().toISOString() },
      { onConflict: "key" }
    );
    invalidateAutoTemplatesCache();
    res.json({ success: true });
  } catch (err) {
    req.log.error({ err }, "admin_auto_notif_templates_save_failed");
    res.status(500).json({ error: "Failed to save templates" });
  }
});

router.post("/admin/users/:userId/restrict", async (req, res): Promise<void> => {
  if (!verifyAdmin(req, res)) return;
  const { reason, days } = req.body as { reason?: string; days?: number };
  const userId = req.params.userId;
  const until = new Date();
  until.setDate(until.getDate() + (days ?? 7));
  try {
    const { error } = await supabaseAdmin!.from("bans").upsert({
      user_id: userId,
      restricted: true,
      restrict_reason: reason ?? "",
      restricted_until: until.toISOString(),
      updated_at: new Date().toISOString(),
    }, { onConflict: "user_id" });
    if (error) {
      req.log.error({ err: error, userId }, "admin_restrict_failed");
      res.status(500).json({ error: "Failed to restrict user" });
      return;
    }
  } catch (err) {
    req.log.error({ err, userId }, "admin_restrict_failed");
    res.status(500).json({ error: "Failed to restrict user" });
    return;
  }
  res.json({ success: true });
  void getAutoNotifTemplates().then(tpl => {
    const daysStr = String(days ?? 7);
    const reasonSuffix = reason ? reason + " " : "";
    return emitNotification({
      title: interpolate(tpl.accountRestrict.title, { days: daysStr }),
      body: interpolate(tpl.accountRestrict.body, { days: daysStr, reason: reasonSuffix }),
      type: "warning",
      icon: "alert-triangle",
      recipientType: "user",
      targetUserId: req.params.userId,
      actionUrl: "/app/home",
      category: "account",
      sender: "فريق LiraPro",
      skipDedup: true,
    });
  }).catch(() => {});
});

router.post("/admin/users/:userId/unrestrict", async (req, res): Promise<void> => {
  if (!verifyAdmin(req, res)) return;
  const userId = req.params.userId;
  try {
    const { error } = await supabaseAdmin!.from("bans").upsert({
      user_id: userId,
      restricted: false,
      restrict_reason: null,
      restricted_until: null,
      updated_at: new Date().toISOString(),
    }, { onConflict: "user_id" });
    if (error) {
      req.log.error({ err: error, userId }, "admin_unrestrict_failed");
      res.status(500).json({ error: "Failed to unrestrict user" });
      return;
    }
  } catch (err) {
    req.log.error({ err, userId }, "admin_unrestrict_failed");
    res.status(500).json({ error: "Failed to unrestrict user" });
    return;
  }
  res.json({ success: true });
  void getAutoNotifTemplates().then(tpl => emitNotification({
    title: tpl.accountUnrestrict.title,
    body: tpl.accountUnrestrict.body,
    type: "success",
    icon: "check-circle",
    recipientType: "user",
    targetUserId: req.params.userId,
    actionUrl: "/app/home",
    category: "account",
    sender: "فريق LiraPro",
    skipDedup: true,
  })).catch(() => {});
});

router.post("/admin/users/:userId/soft-delete", async (req, res): Promise<void> => {
  if (!verifyAdmin(req, res)) return;
  const { reason } = req.body as { reason?: string };
  const userId = req.params.userId;
  try {
    const { error } = await supabaseAdmin!.from("bans").upsert({
      user_id: userId,
      soft_deleted: true,
      delete_reason: reason ?? "",
      deleted_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }, { onConflict: "user_id" });
    if (error) {
      req.log.error({ err: error, userId }, "admin_soft_delete_failed");
      res.status(500).json({ error: "Failed to soft-delete user" });
      return;
    }
  } catch (err) {
    req.log.error({ err, userId }, "admin_soft_delete_failed");
    res.status(500).json({ error: "Failed to soft-delete user" });
    return;
  }
  res.json({ success: true });
  void getAutoNotifTemplates().then(tpl => {
    const reasonSuffix = reason ? reason + " " : "";
    return emitNotification({
      title: tpl.accountSuspend.title,
      body: interpolate(tpl.accountSuspend.body, { reason: reasonSuffix }),
      type: "warning",
      icon: "alert-triangle",
      recipientType: "user",
      targetUserId: req.params.userId,
      actionUrl: "/app/home",
      category: "account",
      sender: "فريق LiraPro",
      skipDedup: true,
    });
  }).catch(() => {});
});

router.post("/admin/users/:userId/undelete", async (req, res): Promise<void> => {
  if (!verifyAdmin(req, res)) return;
  const userId = req.params.userId;
  try {
    const { error } = await supabaseAdmin!.from("bans").upsert({
      user_id: userId,
      soft_deleted: false,
      delete_reason: null,
      deleted_at: null,
      permanently_deleted: false,
      permanently_deleted_at: null,
      updated_at: new Date().toISOString(),
    }, { onConflict: "user_id" });
    if (error) {
      req.log.error({ err: error, userId }, "admin_undelete_failed");
      res.status(500).json({ error: "Failed to undelete user" });
      return;
    }
  } catch (err) {
    req.log.error({ err, userId }, "admin_undelete_failed");
    res.status(500).json({ error: "Failed to undelete user" });
    return;
  }
  res.json({ success: true });
  void getAutoNotifTemplates().then(tpl => emitNotification({
    title: tpl.accountRestore.title,
    body: tpl.accountRestore.body,
    type: "success",
    icon: "check-circle",
    recipientType: "user",
    targetUserId: req.params.userId,
    actionUrl: "/app/home",
    category: "account",
    sender: "فريق LiraPro",
    skipDedup: true,
  })).catch(() => {});
});

// ── Permanent delete user ────────────────────────────────────────────────────
// NOTE: We do NOT delete from Supabase auth because cascade delete would also
// remove the profiles row and then the bans row (ON DELETE CASCADE chain),
// making the user invisible to the admin panel. Instead we ban the auth account
// permanently so the user cannot log in, and mark permanently_deleted in bans.
router.delete("/admin/users/:userId", async (req, res): Promise<void> => {
  if (!verifyAdmin(req, res)) return;
  const userId = req.params.userId;
  try {
    // 1. Mark as permanently deleted in bans (preserves admin-panel record)
    const { error: bansError } = await supabaseAdmin!.from("bans").upsert({
      user_id: userId,
      permanently_deleted: true,
      permanently_deleted_at: new Date().toISOString(),
      soft_deleted: true,
      deleted_at: new Date().toISOString(),
      banned: true,
      ban_reason: "حذف نهائي من قبل المدير",
      banned_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }, { onConflict: "user_id" });
    if (bansError) {
      req.log.error({ err: bansError, userId }, "admin_permanent_delete_failed");
      res.status(500).json({ error: "Failed to delete user" });
      return;
    }

    // 2. Remove from Drizzle users so vendor checks return 403
    try { await db.delete(usersTable).where(eq(usersTable.supabaseId, userId)); } catch (err) {
      req.log.warn({ err, userId }, "permanent_delete: drizzle user cleanup failed");
    }

    // 3. Permanently ban in Supabase auth so user cannot log in (no cascade-delete)
    try {
      const { error: authError } = await supabaseAdmin!.auth.admin.updateUserById(userId, { ban_duration: "876000h" });
      if (authError) {
        req.log.error({ err: authError, userId }, "admin_permanent_delete_failed");
        res.status(500).json({ error: "Failed to revoke auth access for deleted user" });
        return;
      }
    } catch (err) {
      req.log.error({ err, userId }, "admin_permanent_delete_failed");
      res.status(500).json({ error: "Failed to revoke auth access for deleted user" });
      return;
    }

    res.json({ success: true });
  } catch (err) {
    req.log.error({ err, userId }, "admin_permanent_delete_failed");
    res.status(500).json({ error: "Failed to delete user" });
  }
});

// ── Public ban-status check ──────────────────────────────────────────────────
router.get("/users/ban-status/:userId", async (req, res): Promise<void> => {
  try {
    const { data } = await supabaseAdmin!
      .from("bans")
      .select("*")
      .eq("user_id", req.params.userId)
      .single();

    if (!data) {
      res.json({ banned: false, restricted: false, softDeleted: false });
      return;
    }

    const now = new Date();
    const isRestricted = !!(data.restricted && data.restricted_until && new Date(data.restricted_until) > now);

    res.json({
      banned: data.banned ?? false,
      banReason: data.ban_reason ?? null,
      bannedAt: data.banned_at ?? null,
      restricted: isRestricted,
      restrictedUntil: isRestricted ? data.restricted_until : null,
      restrictReason: isRestricted ? data.restrict_reason : null,
      softDeleted: data.soft_deleted ?? false,
      deletedAt: data.deleted_at ?? null,
      deleteReason: data.delete_reason ?? null,
    });
  } catch (err) {
    req.log.error({ err, userId: req.params.userId }, "ban_status_fetch_failed");
    res.json({ banned: false, restricted: false, softDeleted: false });
  }
});

// ── Rate Overrides ───────────────────────────────────────────────────────────
router.get("/admin/rate-overrides", async (_req, res): Promise<void> => {
  res.json(await getAllOverrides());
});

router.post("/admin/rate-overrides", async (req, res): Promise<void> => {
  if (!verifyAdmin(req, res)) return;
  const { code, buyPrice, sellPrice } = req.body as { code: string; buyPrice?: number; sellPrice?: number };
  if (!code) { res.status(400).json({ error: "code required" }); return; }
  const actor = await resolveAdminActor(req);
  const entry = await setOverride(code, buyPrice, sellPrice, actor);
  res.json(entry);
});

router.delete("/admin/rate-overrides/:code", async (req, res): Promise<void> => {
  if (!verifyAdmin(req, res)) return;
  const actor = await resolveAdminActor(req);
  const ok = await deleteOverride(req.params.code, actor);
  res.json({ success: ok });
});

router.delete("/admin/rate-overrides", async (req, res): Promise<void> => {
  if (!verifyAdmin(req, res)) return;
  const actor = await resolveAdminActor(req);
  await clearAllOverrides(actor);
  res.json({ success: true });
});

// ── New events since timestamp (for real-time admin alerts) ──────────────────
router.get("/admin/new-events", async (req, res): Promise<void> => {
  if (!verifyAdmin(req, res)) return;
  const since = req.query.since as string | undefined;
  const checkedAt = new Date().toISOString();
  if (!since) {
    res.json({ newUsers: 0, newApplications: 0, checkedAt, since: checkedAt });
    return;
  }
  try {
    const [usersRes, vendorsRes] = await Promise.allSettled([
      supabaseAdmin!.from("profiles").select("*", { count: "exact", head: true }).gt("created_at", since),
      supabaseAdmin!.from("vendors").select("*", { count: "exact", head: true }).gt("created_at", since),
    ]);
    const newUsers = usersRes.status === "fulfilled" ? (usersRes.value.count ?? 0) : 0;
    const newApplications = vendorsRes.status === "fulfilled" ? (vendorsRes.value.count ?? 0) : 0;
    res.json({ newUsers, newApplications, checkedAt, since });
  } catch (err) {
    req.log.error({ err }, "admin_new_events_fetch_failed");
    res.json({ newUsers: 0, newApplications: 0, checkedAt, since });
  }
});
// ── Ban Attempt Tracking ───────────────────────────────────────────────────────
const BAN_ATTEMPTS_FILE = join(dirname(fileURLToPath(import.meta.url)), "../ban-attempts.json");

function readBanAttempts(): unknown[] {
  try {
    if (!existsSync(BAN_ATTEMPTS_FILE)) return [];
    return JSON.parse(readFileSync(BAN_ATTEMPTS_FILE, "utf-8")) as unknown[];
  } catch (err) {
    logger.warn({ err }, "ban_attempts_read_failed");
    return [];
  }
}
function saveBanAttempts(data: unknown[]): void {
  try { writeFileSync(BAN_ATTEMPTS_FILE, JSON.stringify(data, null, 2), "utf-8"); } catch (err) {
    logger.error({ err }, "ban_attempts_write_failed");
  }
}

router.post("/admin/ban-attempt", async (req, res): Promise<void> => {
  try {
    const { userId, email, userAgent, reason, bannedAt } = req.body as {
      userId?: string; email?: string; userAgent?: string; reason?: string; bannedAt?: string;
    };
    const attempt = {
      id: Date.now(),
      userId: userId ?? "unknown",
      email: email ?? "unknown",
      userAgent: userAgent ?? "",
      reason: reason ?? "",
      bannedAt: bannedAt ?? null,
      attemptedAt: new Date().toISOString(),
      ip: req.ip ?? req.socket?.remoteAddress ?? "unknown",
    };
    const all = readBanAttempts();
    all.push(attempt);
    saveBanAttempts(all.slice(-500));
    res.json({ success: true });
  } catch (err) {
    req.log.error({ err }, "admin_ban_attempt_record_failed");
    res.status(500).json({ error: "Failed to record ban attempt" });
  }
});

router.get("/admin/ban-attempts", async (req, res): Promise<void> => {
  if (!verifyAdmin(req, res)) return;
  const all = readBanAttempts() as Array<Record<string, unknown>>;
  res.json(all.slice(-100).reverse());
});

export default router;
