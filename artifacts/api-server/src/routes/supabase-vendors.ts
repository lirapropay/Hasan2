import { Router, type Request, type Response } from "express";
import { requireSupabaseAuth } from "../middlewares/requireSupabaseAuth.js";
import { supabaseAdmin } from "../lib/supabase-admin.js";
import { db, usersTable, vendorProfilesTable, type VendorCategory } from "@workspace/db";
import { eq, sql } from "drizzle-orm";
import { addRequest, getAllRequests, markHandled, cancelRequestByWallet, deleteRequestById } from "../services/deletionService.js";
import { readFileSync, writeFileSync, existsSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import { emitNotification, broadcastSSE } from "../services/notificationService.js";
import { logger } from "../lib/logger.js";
import { getAdminToken } from "../lib/adminToken.js";

const __vendorsDir = dirname(fileURLToPath(import.meta.url));
const USER_NOTIF_FILE = join(__vendorsDir, "../user-notifications.json");
const VENDOR_RESTRICT_FILE = join(__vendorsDir, "../vendor-restrictions.json");

interface VendorRestriction {
  isRestricted: boolean;
  restrictedUntil: string | null;
  reason: string;
}

function readVendorRestrictions(): Record<string, VendorRestriction> {
  try {
    if (!existsSync(VENDOR_RESTRICT_FILE)) return {};
    return JSON.parse(readFileSync(VENDOR_RESTRICT_FILE, "utf-8")) as Record<string, VendorRestriction>;
  } catch (err) {
    logger.warn({ err }, "vendor_restrictions_read_failed");
    return {};
  }
}

function saveVendorRestrictions(data: Record<string, VendorRestriction>): void {
  try { writeFileSync(VENDOR_RESTRICT_FILE, JSON.stringify(data, null, 2), "utf-8"); } catch (err) {
    logger.error({ err }, "vendor_restrictions_write_failed");
  }
}

function readUserNotifs(): Record<string, unknown[]> {
  try {
    if (!existsSync(USER_NOTIF_FILE)) return {};
    return JSON.parse(readFileSync(USER_NOTIF_FILE, "utf-8")) as Record<string, unknown[]>;
  } catch (err) {
    logger.warn({ err }, "vendor_user_notifs_read_failed");
    return {};
  }
}

function saveUserNotifs(data: Record<string, unknown[]>): void {
  try { writeFileSync(USER_NOTIF_FILE, JSON.stringify(data, null, 2), "utf-8"); } catch (err) {
    logger.error({ err }, "vendor_user_notifs_write_failed");
  }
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

// ── List all vendors ──────────────────────────────────────────────────────────
router.get("/admin/vendors", async (req, res): Promise<void> => {
  if (!verifyAdmin(req, res)) return;
  try {
    const { data, error } = await supabaseAdmin!
      .from("vendors")
      .select("*, profiles(email, first_name, last_name, phone, governorate, city)")
      .order("created_at", { ascending: false });
    if (error) throw error;
    const restrictions = readVendorRestrictions();
    const now = new Date();
    const enriched = (data ?? []).map((v: Record<string, unknown>) => {
      const r = restrictions[v.user_id as string];
      const isRestricted = r?.isRestricted && (!r.restrictedUntil || new Date(r.restrictedUntil) > now);
      return { ...v, isRestricted: !!isRestricted };
    });
    res.json(enriched);
  } catch (err) {
    req.log.error({ err }, "admin_vendors_fetch_failed");
    res.status(500).json({ error: "Failed to load vendors" });
  }
});

// ── Create vendor ─────────────────────────────────────────────────────────────
router.post("/admin/vendors", async (req, res): Promise<void> => {
  if (!verifyAdmin(req, res)) return;
  const body = req.body as {
    user_id?: string;
    business_name: string;
    owner_name?: string;
    phone?: string;
    email?: string;
    governorate?: string;
    city?: string;
    address?: string;
    category_ids?: string[];
    trust_score?: number;
    is_golden?: boolean;
    badge_type?: string;
  };
  if (!body.business_name) {
    res.status(400).json({ error: "business_name is required" });
    return;
  }
  try {
    const { data, error } = await supabaseAdmin!
      .from("vendors")
      .insert({
        user_id: body.user_id ?? null,
        business_name: body.business_name,
        owner_name: body.owner_name ?? null,
        phone: body.phone ?? null,
        email: body.email ?? null,
        governorate: body.governorate ?? null,
        city: body.city ?? null,
        address: body.address ?? null,
        category_ids: body.category_ids ?? [],
        trust_score: body.trust_score ?? 5,
        is_golden: body.is_golden ?? false,
        badge_type: body.badge_type ?? "none",
        is_active: true,
        verified: false,
      })
      .select()
      .single();
    if (error) throw error;

    // If user_id given, upgrade their role to vendor in both tables
    if (body.user_id) {
      await supabaseAdmin!
        .from("profiles")
        .update({ role: "vendor", account_type: "provider", updated_at: new Date().toISOString() })
        .eq("id", body.user_id);
      const existing = await db.select({ id: usersTable.supabaseId }).from(usersTable).where(eq(usersTable.supabaseId, body.user_id)).limit(1);
      if (existing.length > 0) {
        await db.update(usersTable).set({ role: "vendor", updatedAt: new Date() }).where(eq(usersTable.supabaseId, body.user_id));
      } else {
        await db.insert(usersTable).values({ supabaseId: body.user_id, email: body.email ?? "", role: "vendor", profileCompleted: false }).onConflictDoNothing();
      }

      // Sync to Drizzle vendor_profiles so link-by-email and profile lookups work
      try {
        await db.insert(vendorProfilesTable).values({
          supabaseId: body.user_id,
          businessName: body.business_name,
          fullName: body.owner_name ?? body.business_name,
          email: body.email ?? "",
          phone: body.phone ?? "",
          governorate: body.governorate ?? "",
          city: body.city ?? "",
          address: body.address ?? "",
          category: (body.category_ids?.[0] ?? "local_market") as VendorCategory,
        }).onConflictDoUpdate({
          target: vendorProfilesTable.supabaseId,
          set: {
            businessName: body.business_name,
            fullName: body.owner_name ?? body.business_name,
            email: body.email ?? "",
            phone: body.phone ?? "",
            governorate: body.governorate ?? "",
            city: body.city ?? "",
            address: body.address ?? "",
            updatedAt: new Date(),
          },
        });
      } catch (syncErr) {
        req.log.warn({ syncErr }, "vendor_profiles sync skipped (non-fatal)");
      }
    }

    // Log admin action
    await supabaseAdmin!.from("admin_logs").insert({
      action: "vendor_created",
      target_type: "vendor",
      target_id: String(data?.id),
      details: `Created vendor: ${body.business_name}`,
    });

    req.log.info({ vendor_id: data?.id }, "Vendor created via Supabase");
    res.status(201).json(data);

    // Notify the linked user (type: success) — non-blocking
    if (body.user_id) {
      // Broadcast profile_updated SSE so the vendor's sidebar updates immediately
      broadcastSSE("profile_updated", { userId: body.user_id }, body.user_id);
      void emitNotification({
        title: "تم تفعيل حساب التاجر ✓",
        body: `مرحباً! تم تفعيل حساب التاجر "${body.business_name}" بنجاح. يمكنك الآن إضافة أسعارك.`,
        type: "success",
        icon: "store",
        recipientType: "user",
        targetUserId: body.user_id,
        actionUrl: "/app/vendor",
        skipDedup: true,
      }).catch(() => {});
    }
  } catch (err) {
    req.log.error({ err }, "Failed to create vendor");
    res.status(500).json({ error: "Failed to create vendor" });
  }
});

// ── Update vendor ─────────────────────────────────────────────────────────────
router.patch("/admin/vendors/:id", async (req, res): Promise<void> => {
  if (!verifyAdmin(req, res)) return;
  const body = req.body as Record<string, unknown>;
  try {
    // Map camelCase frontend fields → snake_case Supabase columns
    const update: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (body.businessName !== undefined) update.business_name = body.businessName;
    if (body.business_name !== undefined) update.business_name = body.business_name;
    if (body.fullName !== undefined) update.owner_name = body.fullName;
    if (body.owner_name !== undefined) update.owner_name = body.owner_name;
    if (body.email !== undefined) update.email = body.email;
    if (body.phone !== undefined) update.phone = body.phone;
    if (body.governorate !== undefined) update.governorate = body.governorate;
    if (body.city !== undefined) update.city = body.city;
    if (body.address !== undefined) update.address = body.address;
    if (body.category !== undefined) update.category_ids = [body.category];
    if (body.category_ids !== undefined) update.category_ids = body.category_ids;
    if (body.trustScore !== undefined) update.trust_score = Math.min(10, Math.max(1, Math.round(Number(body.trustScore) / 10)));
    if (body.trust_score !== undefined) update.trust_score = body.trust_score;
    if (body.is_active !== undefined) update.is_active = body.is_active;
    if (body.isActive !== undefined) update.is_active = body.isActive;
    if (body.is_golden !== undefined) update.is_golden = body.is_golden;
    if (body.badge_type !== undefined) update.badge_type = body.badge_type;

    const { data, error } = await supabaseAdmin!
      .from("vendors")
      .update(update)
      .eq("id", req.params.id)
      .select()
      .single();
    if (error) throw error;

    // Sync to Drizzle vendorProfilesTable so the vendor's own dashboard reflects edits immediately.
    const v = data as Record<string, unknown>;
    const linkedUserId = v.user_id as string | null;
    if (linkedUserId) {
      const drizzleUpdate: Partial<{
        businessName: string; fullName: string; email: string; phone: string;
        governorate: string; city: string; address: string;
        category: import("@workspace/db").VendorCategory;
        trustScore: number; isActive: boolean; updatedAt: Date;
      }> = { updatedAt: new Date() };
      if (update.business_name) drizzleUpdate.businessName = String(update.business_name);
      if (update.owner_name)    drizzleUpdate.fullName      = String(update.owner_name);
      if (update.email)         drizzleUpdate.email         = String(update.email);
      if (update.phone)         drizzleUpdate.phone         = String(update.phone);
      if (update.governorate)   drizzleUpdate.governorate   = String(update.governorate);
      if (update.city)          drizzleUpdate.city          = String(update.city);
      if (update.address)       drizzleUpdate.address       = String(update.address);
      if (update.trust_score !== undefined) drizzleUpdate.trustScore = (Number(update.trust_score)) * 10;
      if (update.is_active !== undefined)   drizzleUpdate.isActive   = Boolean(update.is_active);
      if (Array.isArray(update.category_ids) && (update.category_ids as string[]).length > 0) {
        drizzleUpdate.category = (update.category_ids as string[])[0] as import("@workspace/db").VendorCategory;
      }
      await db.update(vendorProfilesTable).set(drizzleUpdate).where(eq(vendorProfilesTable.supabaseId, linkedUserId));
    }

    res.json(data);

    // Write notification to local JSON (same pattern as /notifications/user endpoint)
    const notifyTitle = body.notifyTitle as string | undefined;
    const notifyBodyText = body.notifyBody as string | undefined;
    const notifyType = (body.notifyType as string) ?? "info";
    if (notifyTitle && notifyBodyText && linkedUserId) {
      try {
        const all = readUserNotifs();
        if (!all[linkedUserId]) all[linkedUserId] = [];
        const localEntry = {
          id: Date.now(),
          title: notifyTitle,
          body: notifyBodyText,
          type: notifyType,
          icon: "store",
          recipient: "specific",
          targetWalletId: linkedUserId,
          createdAt: new Date().toISOString(),
        };
        all[linkedUserId] = [localEntry, ...all[linkedUserId]].slice(0, 30);
        saveUserNotifs(all);
        // Send push notification + SSE — non-blocking
        void emitNotification({
          title: notifyTitle,
          body: notifyBodyText,
          type: notifyType as "success" | "warning" | "info" | "error",
          icon: "store",
          recipientType: "user",
          targetUserId: linkedUserId,
          actionUrl: "/app/vendor",
          category: "vendors",
          skipDedup: true,
        }).catch(() => {});
        // Also try Supabase (non-blocking)
        void (async () => {
          try {
            await supabaseAdmin!
              .from("notifications")
              .insert({ user_id: linkedUserId, title: notifyTitle, body: notifyBodyText, type: notifyType, read: false });
          } catch (err) {
            req.log.warn({ err, linkedUserId }, "vendor_patch: supabase notification insert failed");
          }
        })();
      } catch (err) {
        req.log.warn({ err, linkedUserId }, "vendor_patch: notification emit failed (non-critical)");
      }
    }
  } catch (err) {
    req.log.error({ err }, "vendor patch failed");
    res.status(500).json({ error: "Failed to update vendor" });
  }
});

// ── Upload vendor logo (admin) ─────────────────────────────────────────────────
router.post("/admin/vendors/:id/logo", async (req, res): Promise<void> => {
  if (!verifyAdmin(req, res)) return;
  const { dataUrl } = req.body as { dataUrl?: string };
  if (!dataUrl || !dataUrl.startsWith("data:image/")) {
    res.status(400).json({ error: "dataUrl required (image)" }); return;
  }
  const matches = dataUrl.match(/^data:(image\/\w+);base64,(.+)$/);
  if (!matches) { res.status(400).json({ error: "Invalid dataUrl" }); return; }
  const mimeType = matches[1]!;
  const ext = mimeType.split("/")[1] ?? "jpg";
  const buffer = Buffer.from(matches[2]!, "base64");
  if (buffer.byteLength > 3 * 1024 * 1024) {
    res.status(413).json({ error: "الصورة أكبر من 3 ميغابايت" }); return;
  }

  const BUCKET = "avatars";
  const SIZE_LIMIT = 10 * 1024 * 1024; // 10MB
  try {
    const { data: buckets } = await supabaseAdmin!.storage.listBuckets();
    if (!buckets?.find((b) => b.name === BUCKET)) {
      await supabaseAdmin!.storage.createBucket(BUCKET, { public: true, fileSizeLimit: SIZE_LIMIT });
    } else {
      await supabaseAdmin!.storage.updateBucket(BUCKET, { public: true, fileSizeLimit: SIZE_LIMIT });
    }
  } catch (err) {
    req.log.warn({ err, BUCKET }, "vendor_logo_upload: bucket ensure failed (continuing)");
  }

  const path = `vendors/${req.params.id}/logo.${ext}`;
  const { error: uploadErr } = await supabaseAdmin!.storage
    .from(BUCKET).upload(path, buffer, { contentType: mimeType, upsert: true });
  if (uploadErr) {
    res.status(500).json({ error: "فشل رفع الصورة: " + uploadErr.message }); return;
  }
  const { data: urlData } = supabaseAdmin!.storage.from(BUCKET).getPublicUrl(path);
  const publicUrl = urlData.publicUrl + `?t=${Date.now()}`;

  // Update Supabase vendors table + get user_id for Drizzle sync
  const { data: updatedVendor } = await supabaseAdmin!
    .from("vendors")
    .update({ logo_url: publicUrl, updated_at: new Date().toISOString() })
    .eq("id", req.params.id)
    .select("user_id")
    .single();

  // Sync to Drizzle (best-effort)
  if (updatedVendor?.user_id) {
    try {
      await db.update(vendorProfilesTable).set({ logoUrl: publicUrl, updatedAt: new Date() }).where(eq(vendorProfilesTable.supabaseId, updatedVendor.user_id as string));
    } catch (err) {
      req.log.warn({ err, userId: updatedVendor.user_id }, "vendor_logo_upload: drizzle sync failed (non-critical)");
    }
  }

  res.json({ url: publicUrl });
});

// ── Delete vendor logo ────────────────────────────────────────────────────────
router.delete("/admin/vendors/:id/logo", async (req, res): Promise<void> => {
  if (!verifyAdmin(req, res)) return;
  const { id } = req.params;
  try {
    // Clear logo_url in Supabase vendors table
    const { data: vendor, error } = await supabaseAdmin!
      .from("vendors")
      .update({ logo_url: null, updated_at: new Date().toISOString() })
      .eq("id", id)
      .select("user_id")
      .single();
    if (error) {
      res.status(500).json({ error: error.message }); return;
    }
    // Sync to Drizzle (best-effort)
    if (vendor?.user_id) {
      try {
        await db.update(vendorProfilesTable).set({ logoUrl: null, updatedAt: new Date() }).where(eq(vendorProfilesTable.supabaseId, vendor.user_id as string));
      } catch (err) {
        req.log.warn({ err }, "vendor_logo_delete: drizzle sync failed (non-critical)");
      }
    }
    res.json({ ok: true });
  } catch (err) {
    req.log.error({ err, id }, "vendor_logo_delete_failed");
    res.status(500).json({ error: "خطأ في حذف الصورة" });
  }
});

// ── Delete vendor ─────────────────────────────────────────────────────────────
router.delete("/admin/vendors/:id", async (req, res): Promise<void> => {
  if (!verifyAdmin(req, res)) return;
  const { notifyTitle, notifyBody, notifyType, notifyCategory } = (req.body ?? {}) as {
    notifyTitle?: string; notifyBody?: string; notifyType?: string; notifyCategory?: string;
  };
  try {
    // Get vendor first to revert user role (also try supabase_id as fallback)
    const { data: vendor } = await supabaseAdmin!
      .from("vendors")
      .select("user_id, supabase_id, email, business_name")
      .eq("id", req.params.id)
      .single();

    // Determine which user this vendor is linked to
    const vendorUserId = (vendor as Record<string, unknown> | null)?.user_id as string | null
      ?? (vendor as Record<string, unknown> | null)?.supabase_id as string | null;

    await supabaseAdmin!.from("vendors").delete().eq("id", req.params.id);

    if (vendorUserId) {
      const { error: profileUpdateError } = await supabaseAdmin!
        .from("profiles")
        .update({ role: "user", account_type: "private", updated_at: new Date().toISOString() })
        .eq("id", vendorUserId);
      if (profileUpdateError) {
        req.log.error({ profileUpdateError, vendorUserId }, "vendor delete: failed to update profile");
      }
      // Clean up Drizzle tables so requireVendor returns 403 immediately
      await Promise.allSettled([
        db.update(usersTable).set({ role: "user" }).where(eq(usersTable.supabaseId, vendorUserId)),
        db.delete(vendorProfilesTable).where(eq(vendorProfilesTable.supabaseId, vendorUserId)),
      ]);
    } else {
      req.log.warn({ vendorId: req.params.id }, "vendor delete: no user_id — trying email fallback");
    }

    // Always clean up vendorProfilesTable by email so link-by-email cannot re-link a deleted vendor.
    // This handles the case where user_id was null (vendor created without account link).
    const vendorEmail = (vendor as Record<string, unknown> | null)?.email as string | null;
    if (vendorEmail) {
      const normalizedEmail = vendorEmail.toLowerCase().trim();
      // Delete from Drizzle vendorProfilesTable by email
      await db.delete(vendorProfilesTable).where(
        sql`lower(${vendorProfilesTable.email}) = ${normalizedEmail}`
      );
      // If we still haven't found the linked Supabase user, look them up by email in usersTable
      if (!vendorUserId) {
        const [userByEmail] = await db
          .select({ supabaseId: usersTable.supabaseId })
          .from(usersTable)
          .where(sql`lower(${usersTable.email}) = ${normalizedEmail}`);
        if (userByEmail?.supabaseId) {
          await Promise.allSettled([
            db.update(usersTable).set({ role: "user" }).where(eq(usersTable.supabaseId, userByEmail.supabaseId)),
            supabaseAdmin!.from("profiles").update({ role: "user", account_type: "private", updated_at: new Date().toISOString() }).eq("id", userByEmail.supabaseId),
          ]);
        }
      }
    }

    try {
      await supabaseAdmin!.from("admin_logs").insert({
        action: "vendor_deleted",
        target_type: "vendor",
        target_id: req.params.id,
        details: `Deleted vendor: ${vendor?.business_name ?? req.params.id}`,
      });
    } catch (err) {
      req.log.warn({ err }, "vendor_delete: admin_logs insert failed (non-critical)");
    }

    res.json({ ok: true });

    // Always notify the vendor's linked user about deletion
    if (vendorUserId) {
      const finalTitle = (notifyTitle && notifyTitle.trim()) || "تم حذف حساب التاجر";
      const finalBody = (notifyBody && notifyBody.trim()) || "تم حذف حسابك التجاري من منصة LiraPro. للاستفسار تواصل مع فريق الدعم.";
      void emitNotification({
        title: finalTitle,
        body: finalBody,
        type: (notifyType ?? "warning") as "info" | "success" | "warning" | "error",
        icon: "bell",
        recipientType: "user",
        targetUserId: vendorUserId,
        actionUrl: "/app/home",
        category: notifyCategory ?? "account",
        skipDedup: true,
      });
    }
  } catch (err) {
    req.log.error({ err, vendorId: req.params.id }, "admin_vendor_delete_failed");
    res.status(500).json({ error: "Failed to delete vendor" });
  }
});

// ── Deletion requests ─────────────────────────────────────────────────────────
router.get("/admin/deletion-requests", async (req, res): Promise<void> => {
  if (!verifyAdmin(req, res)) return;
  try {
    const { data, error } = await supabaseAdmin!
      .from("delete_requests")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) throw error;

    // Fetch profiles to get names/emails for each requester
    const userIds = (data ?? [])
      .map((r: Record<string, unknown>) => String(r.user_id ?? ''))
      .filter(Boolean);
    const { data: profiles } = userIds.length > 0
      ? await supabaseAdmin!.from("profiles").select("id, first_name, last_name, email").in("id", userIds)
      : { data: [] };
    const profileMap = Object.fromEntries(
      (profiles ?? []).map((p: Record<string, unknown>) => [String(p.id), p])
    );

    const supabaseRows = (data ?? []).map((r: Record<string, unknown>) => {
      const p = profileMap[String(r.user_id ?? '')] as Record<string, unknown> | undefined;
      const firstName = String(p?.first_name ?? '');
      const lastName = String(p?.last_name ?? '');
      const fullName = [firstName, lastName].filter(Boolean).join(' ') || undefined;
      const st = String(r.status ?? 'pending');
      return {
        id: String(r.id),
        walletId: String(r.user_id ?? ''),
        fullName,
        email: (p?.email as string | undefined) ?? (r.email as string | undefined),
        reason: r.reason as string | undefined,
        status: (st === 'handled' || st === 'approved'
          ? 'handled'
          : st === 'rejected'
          ? 'rejected'
          : 'pending') as 'pending' | 'handled' | 'rejected',
        requestedAt: String(r.created_at ?? new Date().toISOString()),
        handledAt: r.reviewed_at as string | undefined,
      };
    });

    const jsonRows = getAllRequests();
    const supabaseIds = new Set(supabaseRows.map(r => r.walletId));
    const uniqueJson = jsonRows.filter(r => !supabaseIds.has(r.walletId ?? ''));
    res.json([...supabaseRows, ...uniqueJson]);
  } catch (err) {
    req.log.error({ err }, "admin_deletion_requests_fetch_failed");
    res.json(getAllRequests());
  }
});

router.post("/admin/deletion-requests", async (req, res): Promise<void> => {
  const { user_id, reason, walletId, fullName, email, accountType } = req.body as {
    user_id?: string; reason?: string;
    walletId?: string; fullName?: string; email?: string; accountType?: string;
  };
  const userId = user_id ?? walletId ?? '';
  if (!userId) { res.status(400).json({ error: "user_id required" }); return; }
  try {
    const { data, error } = await supabaseAdmin!
      .from("delete_requests")
      .insert({ user_id: userId, reason: reason ?? null, status: "pending" })
      .select()
      .single();
    if (error) throw error;
    res.json(data);
  } catch (err) {
    req.log.warn({ err, userId }, "deletion_request_supabase_insert_failed — falling back to JSON");
    const entry = addRequest({ walletId: userId, fullName, email, accountType, reason });
    res.json(entry);
  }
});

router.patch("/admin/deletion-requests/:id", async (req, res): Promise<void> => {
  if (!verifyAdmin(req, res)) return;
  const { status, notifyWalletId, notifyTitle, notifyBody, notifyType, notifyCategory } = req.body as {
    status: string;
    notifyWalletId?: string; notifyTitle?: string; notifyBody?: string; notifyType?: string; notifyCategory?: string;
  };
  try {
    const { data, error } = await supabaseAdmin!
      .from("delete_requests")
      .update({ status, reviewed_at: new Date().toISOString() })
      .eq("id", req.params.id)
      .select()
      .single();
    if (error) throw error;
    res.json(data);
  } catch (err) {
    req.log.warn({ err, id: req.params.id }, "deletion_request_patch_supabase_failed — falling back to JSON");
    const ok = markHandled(req.params.id ?? '', status === 'rejected' ? 'rejected' : 'handled');
    res.json({ success: ok });
  }
  if (notifyWalletId && notifyTitle && notifyBody) {
    void emitNotification({
      title: notifyTitle,
      body: notifyBody,
      type: (notifyType ?? "info") as "info" | "success" | "warning" | "error",
      icon: "bell",
      recipientType: "user",
      targetUserId: notifyWalletId,
      actionUrl: "/app/home",
      category: notifyCategory ?? "system",
      skipDedup: true,
    });
  }
});

// Cancel by user (walletId = user's own Supabase UUID)
router.delete("/admin/deletion-requests/cancel/:walletId", async (req, res): Promise<void> => {
  try {
    await supabaseAdmin!
      .from("delete_requests")
      .delete()
      .eq("user_id", req.params.walletId)
      .eq("status", "pending");
    cancelRequestByWallet(req.params.walletId);
    res.json({ success: true });
  } catch (err) {
    req.log.warn({ err, walletId: req.params.walletId }, "deletion_request_cancel_supabase_failed — falling back to JSON");
    cancelRequestByWallet(req.params.walletId);
    res.json({ success: true });
  }
});

// Admin hard-delete a single request
router.delete("/admin/deletion-requests/:id", async (req, res): Promise<void> => {
  if (!verifyAdmin(req, res)) return;
  try {
    await supabaseAdmin!.from("delete_requests").delete().eq("id", req.params.id);
    deleteRequestById(req.params.id);
    res.json({ success: true });
  } catch (err) {
    req.log.warn({ err, id: req.params.id }, "deletion_request_hard_delete_supabase_failed — falling back to JSON");
    const ok = deleteRequestById(req.params.id);
    res.json({ success: ok });
  }
});

// ── Broadcast notification to all users (via Supabase) ───────────────────────
router.post("/admin/notifications/broadcast", async (req, res): Promise<void> => {
  if (!verifyAdmin(req, res)) return;
  const { title, body, type = "info" } = req.body as { title: string; body: string; type?: string };
  if (!title || !body) { res.status(400).json({ error: "title and body required" }); return; }
  try {
    // Get all user IDs
    const { data: profiles } = await supabaseAdmin!
      .from("profiles")
      .select("id")
      .neq("role", "admin");

    const notifications = (profiles ?? []).map(p => ({
      user_id: p.id as string,
      title,
      body,
      type,
      read: false,
    }));

    if (notifications.length > 0) {
      await supabaseAdmin!.from("notifications").insert(notifications);
    }

    req.log.info({ count: notifications.length }, "Broadcast notification sent");
    res.json({ success: true, sent: notifications.length });
  } catch (err) {
    req.log.error({ err }, "Failed to broadcast notification");
    res.status(500).json({ error: "Failed to broadcast" });
  }
});

// ── Send notification to specific user ───────────────────────────────────────
router.post("/notifications/user", async (req, res): Promise<void> => {
  const token = req.headers["x-admin-token"];
  if (token !== getAdminToken()) { res.status(401).json({ error: "Unauthorized" }); return; }
  const { user_id, walletId, title, body, type = "admin_message", sender, targetName } = req.body as {
    user_id?: string; walletId?: string; title: string; body: string;
    type?: string; sender?: string; targetName?: string;
  };
  const targetId = user_id ?? walletId;
  if (!targetId || !title || !body) {
    res.status(400).json({ error: "user_id/walletId, title, body required" });
    return;
  }
  try {
    // 1. ALWAYS write to local JSON first (guaranteed delivery — notifications panel reads this)
    const all = readUserNotifs();
    if (!all[targetId]) all[targetId] = [];
    const localEntry = {
      id: Date.now(),
      title,
      body,
      type,
      icon: "admin",
      ...(sender ? { sender } : {}),
      recipient: "specific",
      targetWalletId: targetId,
      ...(targetName ? { targetName } : {}),
      createdAt: new Date().toISOString(),
    };
    all[targetId] = [localEntry, ...all[targetId]].slice(0, 30);
    saveUserNotifs(all);

    // 2. Also try to write to Supabase (for /api/user-messages — non-blocking, failure OK)
    let respData: unknown = { id: localEntry.id, title, body, type, user_id: targetId, read: false };
    try {
      const { data } = await supabaseAdmin!
        .from("notifications")
        .insert({ user_id: targetId, title, body, type, read: false })
        .select()
        .single();
      if (data) respData = data;
    } catch (err) {
      req.log.warn({ err, targetId }, "notifications_user: supabase insert failed — local JSON delivery succeeded");
    }

    res.json(respData);
  } catch (err) {
    req.log.error({ err }, "notifications_user_send_failed");
    res.status(500).json({ error: "Failed to send notification" });
  }
});

// ── Admin logs ────────────────────────────────────────────────────────────────
router.get("/admin/logs", async (req, res): Promise<void> => {
  if (!verifyAdmin(req, res)) return;
  try {
    const { data } = await supabaseAdmin!
      .from("admin_logs")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(100);
    res.json(data ?? []);
  } catch (err) {
    req.log.error({ err }, "admin_logs_fetch_failed");
    res.status(500).json({ error: "Failed to load logs" });
  }
});

// ── Admin messaging — GET all sent admin messages ─────────────────────────────
router.get("/admin/messages", async (req, res): Promise<void> => {
  if (!verifyAdmin(req, res)) return;
  try {
    const { data } = await supabaseAdmin!
      .from("notifications")
      .select("*")
      .eq("type", "admin_message")
      .order("created_at", { ascending: false })
      .limit(200);
    res.json(data ?? []);
  } catch (err) {
    req.log.error({ err }, "admin_messages_fetch_failed");
    res.json([]);
  }
});

// ── User inbox — fetch own messages (auth via Bearer token) ───────────────────
router.get("/user-messages", async (req, res): Promise<void> => {
  const authHeader = req.headers.authorization as string | undefined;
  if (!authHeader?.startsWith("Bearer ")) { res.status(401).json({ error: "Unauthorized" }); return; }
  const token = authHeader.slice(7);
  try {
    const { data: { user } } = await supabaseAdmin!.auth.getUser(token);
    if (!user) { res.status(401).json({ error: "Unauthorized" }); return; }
    const { data } = await supabaseAdmin!
      .from("notifications")
      .select("*")
      .eq("user_id", user.id)
      .eq("type", "admin_message")
      .order("created_at", { ascending: false });
    res.json(data ?? []);
  } catch (err) {
    req.log.error({ err }, "user_messages_fetch_failed");
    res.json([]);
  }
});

// ── Mark message as read ──────────────────────────────────────────────────────
router.patch("/user-messages/:id/read", async (req, res): Promise<void> => {
  const authHeader = req.headers.authorization as string | undefined;
  if (!authHeader?.startsWith("Bearer ")) { res.status(401).json({ error: "Unauthorized" }); return; }
  const token = authHeader.slice(7);
  try {
    const { data: { user } } = await supabaseAdmin!.auth.getUser(token);
    if (!user) { res.status(401).json({ error: "Unauthorized" }); return; }
    await supabaseAdmin!
      .from("notifications")
      .update({ read: true })
      .eq("id", req.params.id)
      .eq("user_id", user.id);
    res.json({ success: true });
  } catch (err) {
    req.log.error({ err, id: req.params.id }, "user_message_mark_read_failed");
    res.json({ success: false });
  }
});

// ── User notifications from local JSON (fallback when Supabase write fails) ───
router.get("/user-notifications", async (req, res): Promise<void> => {
  const authHeader = req.headers.authorization as string | undefined;
  if (!authHeader?.startsWith("Bearer ")) { res.status(401).json({ error: "Unauthorized" }); return; }
  const token = authHeader.slice(7);
  try {
    const { data: { user } } = await supabaseAdmin!.auth.getUser(token);
    if (!user) { res.status(401).json({ error: "Unauthorized" }); return; }
    const all = readUserNotifs();
    const msgs = (all[user.id] ?? []) as Array<Record<string, unknown>>;
    res.json(msgs.map(m => ({
      id: m.id ?? Date.now(),
      title: m.title ?? '',
      body: m.body ?? '',
      type: m.type ?? 'admin_message',
      user_id: user.id,
      read: (m as { read?: boolean }).read ?? false,
      created_at: m.createdAt ?? new Date().toISOString(),
    })));
  } catch (err) {
    req.log.error({ err }, "user_notifications_fetch_failed");
    res.json([]);
  }
});

// ── Mark local notification as read ──────────────────────────────────────────
router.patch("/user-notifications/:id/read", async (req, res): Promise<void> => {
  const authHeader = req.headers.authorization as string | undefined;
  if (!authHeader?.startsWith("Bearer ")) { res.status(401).json({ error: "Unauthorized" }); return; }
  const token = authHeader.slice(7);
  try {
    const { data: { user } } = await supabaseAdmin!.auth.getUser(token);
    if (!user) { res.status(401).json({ error: "Unauthorized" }); return; }
    const all = readUserNotifs();
    const msgs = (all[user.id] ?? []) as Array<Record<string, unknown>>;
    const targetId = Number(req.params.id);
    all[user.id] = msgs.map(m => m.id === targetId ? { ...m, read: true } : m);
    saveUserNotifs(all);
    res.json({ success: true });
  } catch (err) {
    req.log.error({ err, id: req.params.id }, "user_notification_mark_read_failed");
    res.json({ success: false });
  }
});

// ── App settings ──────────────────────────────────────────────────────────────
router.get("/admin/app-settings", async (req, res): Promise<void> => {
  try {
    const { data } = await supabaseAdmin!.from("app_settings").select("*");
    const map: Record<string, string | null> = {};
    (data ?? []).forEach((s: { key: string; value: string | null }) => { map[s.key] = s.value; });
    res.json(map);
  } catch (err) {
    req.log.error({ err }, "admin_app_settings_fetch_failed");
    res.status(500).json({ error: "Failed to load settings" });
  }
});

router.patch("/admin/app-settings", async (req, res): Promise<void> => {
  if (!verifyAdmin(req, res)) return;
  const { key, value } = req.body as { key: string; value: string | null };
  if (!key) { res.status(400).json({ error: "key required" }); return; }
  try {
    await supabaseAdmin!
      .from("app_settings")
      .upsert({ key, value, updated_at: new Date().toISOString() }, { onConflict: "key" });
    res.json({ success: true });
  } catch (err) {
    req.log.error({ err, key }, "admin_app_setting_update_failed");
    res.status(500).json({ error: "Failed to update setting" });
  }
});

// GET /api/user/deletion-request — authenticated user checks their own deletion request status
// ── Vendor restriction endpoints ──────────────────────────────────────────────

router.get("/admin/vendors/:supabaseId/vendor-restriction-status", async (req, res): Promise<void> => {
  if (!verifyAdmin(req, res)) return;
  const restrictions = readVendorRestrictions();
  const r = restrictions[req.params.supabaseId] ?? null;
  if (!r) { res.json(null); return; }
  const isActive = r.isRestricted && (!r.restrictedUntil || new Date(r.restrictedUntil) > new Date());
  res.json({ ...r, isRestricted: isActive });
});

router.post("/admin/vendors/:supabaseId/vendor-restrict", async (req, res): Promise<void> => {
  if (!verifyAdmin(req, res)) return;
  const { days, reason = "" } = req.body as { days?: number; reason?: string };
  const { supabaseId } = req.params;
  const restrictedUntil = days && days > 0
    ? new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString()
    : null;
  const restrictions = readVendorRestrictions();
  restrictions[supabaseId] = { isRestricted: true, restrictedUntil, reason };
  saveVendorRestrictions(restrictions);
  req.log.info({ supabaseId, days, reason }, "vendor_restricted");
  res.json({ ok: true, restrictedUntil, reason });
});

router.delete("/admin/vendors/:supabaseId/vendor-restrict", async (req, res): Promise<void> => {
  if (!verifyAdmin(req, res)) return;
  const restrictions = readVendorRestrictions();
  delete restrictions[req.params.supabaseId];
  saveVendorRestrictions(restrictions);
  req.log.info({ supabaseId: req.params.supabaseId }, "vendor_unrestricted");
  res.json({ ok: true });
});

router.get("/user/deletion-request", requireSupabaseAuth, async (req, res): Promise<void> => {
  const userId = req.supabaseUserId!;
  try {
    if (supabaseAdmin) {
      const { data } = await supabaseAdmin
        .from("delete_requests")
        .select("status, created_at")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(1);
      if (data && data.length > 0) {
        res.json({ status: data[0].status as string, requestedAt: data[0].created_at as string });
        return;
      }
    }
    // Fallback to local JSON
    const { getAllRequests } = await import("../services/deletionService.js");
    const requests = getAllRequests();
    const found = requests.find(r => r.walletId === userId);
    if (found) {
      res.json({ status: found.status, requestedAt: found.requestedAt });
      return;
    }
    res.json({ status: null });
  } catch (err) {
    req.log.warn({ err, userId }, "user_deletion_request_check_failed");
    res.json({ status: null });
  }
});

export default router;
