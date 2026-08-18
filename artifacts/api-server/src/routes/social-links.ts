import { Router, type IRouter } from "express";
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import { requireSupabaseAuth } from "../middlewares/requireSupabaseAuth.js";

const __dir = dirname(fileURLToPath(import.meta.url));
const DATA_DIR = join(__dir, "../data");
const FILE = join(DATA_DIR, "vendor_social_links.json");

interface SocialLink { username?: string; url: string; }
type Platform = "whatsapp" | "facebook" | "instagram" | "x" | "tiktok";
type SocialLinks = Partial<Record<Platform, SocialLink>>;
type Store = Record<string, SocialLinks>;

function readStore(): Store {
  if (!existsSync(FILE)) return {};
  return JSON.parse(readFileSync(FILE, "utf-8")) as Store;
}

function writeStore(store: Store) {
  if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true });
  writeFileSync(FILE, JSON.stringify(store, null, 2), "utf-8");
}

const router: IRouter = Router();

// GET /api/vendor/social-links — get own social links (vendor auth)
router.get("/vendor/social-links", requireSupabaseAuth, (req, res) => {
  const userId = req.supabaseUserId!;
  const store = readStore();
  res.json(store[userId] ?? {});
});

// PUT /api/vendor/social-links — save own social links (vendor auth)
router.put("/vendor/social-links", requireSupabaseAuth, (req, res) => {
  const userId = req.supabaseUserId!;
  const body = req.body as SocialLinks;
  const ALLOWED_PLATFORMS: Platform[] = ["whatsapp", "facebook", "instagram", "x", "tiktok"];
  const store = readStore();
  const current = store[userId] ?? {};
  for (const p of ALLOWED_PLATFORMS) {
    const val = body[p];
    if (val === null || val === undefined) {
      // keep existing
    } else if (val.url === "" && !val.username) {
      delete current[p]; // clear
    } else {
      current[p] = { username: val.username?.trim() || undefined, url: val.url.trim() };
    }
  }
  store[userId] = current;
  writeStore(store);
  res.json(current);
});

// DELETE platform
router.delete("/vendor/social-links/:platform", requireSupabaseAuth, (req, res) => {
  const userId = req.supabaseUserId!;
  const platform = req.params.platform as Platform;
  const store = readStore();
  const current = store[userId] ?? {};
  delete current[platform];
  store[userId] = current;
  writeStore(store);
  res.json(current);
});

// GET /api/vendor/social-links/public/:userId — public social links for a vendor
router.get("/vendor/social-links/public/:userId", (req, res) => {
  try {
    const userId = req.params.userId;
    const store = readStore();
    res.json(store[userId] ?? {});
  } catch (err) {
    (req as unknown as { log: { error: (o: object, m: string) => void } }).log.error({ err }, "social_links_public_read_failed");
    res.status(500).json({ error: "internal_error" });
  }
});

// GET /api/vendor/search?q=... — search vendors by business name (public)
router.get("/vendor/search", async (req, res) => {
  try {
    const { supabaseAdmin } = await import("../lib/supabase-admin.js");
    const q = ((req.query.q as string) ?? "").trim();
    if (!q || q.length < 1) { res.json([]); return; }
    const { data } = await supabaseAdmin!
      .from("vendors")
      .select("id, business_name, logo_url, is_golden, badge_type, is_active")
      .ilike("business_name", `%${q}%`)
      .eq("is_active", true)
      .limit(12);
    res.setHeader("Cache-Control", "no-store");
    const results = (data ?? []).map((v: Record<string, unknown>) => ({
      vendorId: v.id as string,
      businessName: v.business_name as string,
      logoUrl: (v.logo_url as string | null) ?? null,
      isGolden: (v.is_golden as boolean) ?? false,
      badge_type: (v.badge_type as string) ?? 'none',
    }));
    res.json(results);
  } catch (err) {
    (req as unknown as { log: { error: (o: object, m: string) => void } }).log.error({ err }, "Vendor search failed");
    res.json([]);
  }
});

export default router;
