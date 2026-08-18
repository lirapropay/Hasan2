import { Router, type IRouter } from "express";
import { getSypRateSettings, setSypRateSettings } from "../services/sypRateService.js";
import {
  getGoldOverride, setGoldOverride, clearGoldOverride,
  getAllMetalOverrides, setMetalOverride, clearMetalOverride,
} from "../services/goldMetalRateService.js";
import { resolveAdminActor } from "../lib/resolveAdminActor.js";
import fs from "node:fs";
import path from "node:path";
import { logger } from "../lib/logger.js";
import { getAdminToken } from "../lib/adminToken.js";

// ── Intro Video Settings ──────────────────────────────────────────────────────
const INTRO_SETTINGS_PATH = path.resolve("data/intro-video.json");
const INTRO_VIDEO_PUBLIC_PATH = path.resolve("../syr-syp/public/intro.mp4");

function readIntroSettings(): { enabled: boolean; url: string } {
  try {
    const raw = fs.readFileSync(INTRO_SETTINGS_PATH, "utf-8");
    return JSON.parse(raw) as { enabled: boolean; url: string };
  } catch (err) {
    logger.warn({ err }, "intro_settings_read_failed");
    return { enabled: true, url: "/intro.mp4" };
  }
}

function writeIntroSettings(settings: { enabled: boolean; url: string }) {
  try {
    fs.mkdirSync(path.dirname(INTRO_SETTINGS_PATH), { recursive: true });
    fs.writeFileSync(INTRO_SETTINGS_PATH, JSON.stringify(settings, null, 2), "utf-8");
  } catch (err) {
    logger.error({ err }, "intro_settings_write_failed");
  }
}

const router: IRouter = Router();
function checkAdmin(req: import("express").Request, res: import("express").Response): boolean {
  const token = req.headers["x-admin-token"] as string;
  if (!token || token !== getAdminToken()) {
    res.status(403).json({ error: "Unauthorized" });
    return false;
  }
  return true;
}

// ── SYP Rate ──────────────────────────────────────────────────────────────────

router.get("/settings/syp-rate", async (_req, res): Promise<void> => {
  res.json(await getSypRateSettings());
});

router.post("/settings/syp-rate", async (req, res): Promise<void> => {
  if (!checkAdmin(req, res)) return;
  const { rate, isManual } = req.body as { rate: unknown; isManual: unknown };
  const rateNum = Number(rate);
  if (!Number.isFinite(rateNum) || rateNum <= 0) {
    res.status(400).json({ error: "rate must be a positive number" });
    return;
  }
  const actor = await resolveAdminActor(req);
  const updated = await setSypRateSettings(rateNum, !!isManual, actor);
  req.log.info({ rate: rateNum, isManual, actor }, "SYP rate settings updated");
  res.json(updated);
});

// ── Gold Override ─────────────────────────────────────────────────────────────

router.get("/settings/gold-rate", async (_req, res): Promise<void> => {
  const ovr = await getGoldOverride();
  res.json({ override: ovr, isManual: ovr?.isManual ?? false });
});

router.post("/settings/gold-rate", async (req, res): Promise<void> => {
  if (!checkAdmin(req, res)) return;
  const { pricePerGramSYP } = req.body as { pricePerGramSYP: unknown };
  const price = Number(pricePerGramSYP);
  if (!Number.isFinite(price) || price <= 0) {
    res.status(400).json({ error: "pricePerGramSYP must be a positive number" });
    return;
  }
  const actor = await resolveAdminActor(req);
  const updated = await setGoldOverride(price, actor);
  req.log.info({ pricePerGramSYP: price, actor }, "Gold price override set");
  res.json(updated);
});

router.delete("/settings/gold-rate", async (req, res): Promise<void> => {
  if (!checkAdmin(req, res)) return;
  const actor = await resolveAdminActor(req);
  await clearGoldOverride(actor);
  req.log.info({ actor }, "Gold price override cleared");
  res.json({ ok: true });
});

// ── Metals Override ───────────────────────────────────────────────────────────

router.get("/settings/metal-rates", async (_req, res): Promise<void> => {
  res.json(await getAllMetalOverrides());
});

router.post("/settings/metal-rates/:symbol", async (req, res): Promise<void> => {
  if (!checkAdmin(req, res)) return;
  const symbol = req.params.symbol.toUpperCase();
  const { priceSYP } = req.body as { priceSYP: unknown };
  const price = Number(priceSYP);
  if (!Number.isFinite(price) || price <= 0) {
    res.status(400).json({ error: "priceSYP must be a positive number" });
    return;
  }
  const actor = await resolveAdminActor(req);
  const updated = await setMetalOverride(symbol, price, actor);
  req.log.info({ symbol, priceSYP: price, actor }, "Metal price override set");
  res.json(updated);
});

router.delete("/settings/metal-rates/:symbol", async (req, res): Promise<void> => {
  if (!checkAdmin(req, res)) return;
  const symbol = req.params.symbol.toUpperCase();
  const actor = await resolveAdminActor(req);
  await clearMetalOverride(symbol, actor);
  req.log.info({ symbol, actor }, "Metal price override cleared");
  res.json({ ok: true });
});

// ── Intro Video ───────────────────────────────────────────────────────────────

router.get("/settings/intro-video", (_req, res): void => {
  const settings = readIntroSettings();
  const fileExists = fs.existsSync(INTRO_VIDEO_PUBLIC_PATH);
  res.json({ ...settings, fileExists });
});

router.post("/settings/intro-video", (req, res): void => {
  if (!checkAdmin(req, res)) return;
  const { enabled, url } = req.body as { enabled?: unknown; url?: unknown };
  const current = readIntroSettings();
  const next = {
    enabled: typeof enabled === "boolean" ? enabled : current.enabled,
    url: typeof url === "string" && url ? url : current.url,
  };
  writeIntroSettings(next);
  res.json({ ok: true, ...next });
});

router.post("/settings/intro-video/upload", (req, res): void => {
  if (!checkAdmin(req, res)) return;
  const chunks: Buffer[] = [];
  req.on("data", (chunk: Buffer) => chunks.push(chunk));
  req.on("end", () => {
    try {
      const buf = Buffer.concat(chunks);
      if (buf.length === 0) { res.status(400).json({ error: "Empty file" }); return; }
      fs.mkdirSync(path.dirname(INTRO_VIDEO_PUBLIC_PATH), { recursive: true });
      fs.writeFileSync(INTRO_VIDEO_PUBLIC_PATH, buf);
      // تفعيل الفيديو تلقائياً بعد الرفع
      const s = readIntroSettings();
      writeIntroSettings({ ...s, enabled: true, url: "/intro.mp4" });
      res.json({ ok: true, size: buf.length });
    } catch (e) {
      res.status(500).json({ error: "Write failed", detail: String(e) });
    }
  });
  req.on("error", () => res.status(500).json({ error: "Upload error" }));
});

router.delete("/settings/intro-video", (req, res): void => {
  if (!checkAdmin(req, res)) return;
  // حذف الملف + تعطيل الإعداد
  try { fs.unlinkSync(INTRO_VIDEO_PUBLIC_PATH); } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== "ENOENT") logger.warn({ err }, "settings: intro-video delete failed");
  }
  writeIntroSettings({ enabled: false, url: "/intro.mp4" });
  res.json({ ok: true });
});

// ── Persistent Video Settings ─────────────────────────────────────────────────
const PERSISTENT_SETTINGS_PATH = path.resolve("data/persistent-video.json");
const PERSISTENT_VIDEO_PUBLIC_PATH = path.resolve("../syr-syp/public/persistent-intro.mp4");

function readPersistentSettings(): { enabled: boolean; url: string } {
  try {
    const raw = fs.readFileSync(PERSISTENT_SETTINGS_PATH, "utf-8");
    return JSON.parse(raw) as { enabled: boolean; url: string };
  } catch (err) {
    logger.warn({ err }, "persistent_video_settings_read_failed");
    return { enabled: false, url: "/persistent-intro.mp4" };
  }
}

function writePersistentSettings(settings: { enabled: boolean; url: string }) {
  try {
    fs.mkdirSync(path.dirname(PERSISTENT_SETTINGS_PATH), { recursive: true });
    fs.writeFileSync(PERSISTENT_SETTINGS_PATH, JSON.stringify(settings, null, 2), "utf-8");
  } catch (err) {
    logger.error({ err }, "persistent_video_settings_write_failed");
  }
}

router.get("/settings/persistent-video", (_req, res): void => {
  const settings = readPersistentSettings();
  const fileExists = fs.existsSync(PERSISTENT_VIDEO_PUBLIC_PATH);
  res.json({ ...settings, fileExists });
});

router.post("/settings/persistent-video", (req, res): void => {
  if (!checkAdmin(req, res)) return;
  const { enabled, url } = req.body as { enabled?: unknown; url?: unknown };
  const current = readPersistentSettings();
  const next = {
    enabled: typeof enabled === "boolean" ? enabled : current.enabled,
    url: typeof url === "string" && url ? url : current.url,
  };
  writePersistentSettings(next);
  res.json({ ok: true, ...next });
});

router.post("/settings/persistent-video/upload", (req, res): void => {
  if (!checkAdmin(req, res)) return;
  const chunks: Buffer[] = [];
  req.on("data", (chunk: Buffer) => chunks.push(chunk));
  req.on("end", () => {
    try {
      const buf = Buffer.concat(chunks);
      if (buf.length === 0) { res.status(400).json({ error: "Empty file" }); return; }
      fs.mkdirSync(path.dirname(PERSISTENT_VIDEO_PUBLIC_PATH), { recursive: true });
      fs.writeFileSync(PERSISTENT_VIDEO_PUBLIC_PATH, buf);
      const s = readPersistentSettings();
      writePersistentSettings({ ...s, enabled: true, url: "/persistent-intro.mp4" });
      res.json({ ok: true, size: buf.length });
    } catch (e) {
      res.status(500).json({ error: "Write failed", detail: String(e) });
    }
  });
  req.on("error", () => res.status(500).json({ error: "Upload error" }));
});

router.delete("/settings/persistent-video", (req, res): void => {
  if (!checkAdmin(req, res)) return;
  try { fs.unlinkSync(PERSISTENT_VIDEO_PUBLIC_PATH); } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== "ENOENT") logger.warn({ err }, "settings: persistent-video delete failed");
  }
  writePersistentSettings({ enabled: false, url: "/persistent-intro.mp4" });
  res.json({ ok: true });
});

// ── Intro Image Settings ──────────────────────────────────────────────────────
const INTRO_IMAGE_SETTINGS_PATH = path.resolve("data/intro-image.json");
const INTRO_IMAGE_PUBLIC_DIR = path.resolve("../syr-syp/public");

interface IntroImageSettings { enabled: boolean; url: string; duration: number; }

function readIntroImageSettings(): IntroImageSettings {
  try {
    const raw = fs.readFileSync(INTRO_IMAGE_SETTINGS_PATH, "utf-8");
    return JSON.parse(raw) as IntroImageSettings;
  } catch (err) {
    logger.warn({ err }, "intro_image_settings_read_failed");
    return { enabled: false, url: "/intro-image.jpg", duration: 4 };
  }
}

function writeIntroImageSettings(s: IntroImageSettings) {
  try {
    fs.mkdirSync(path.dirname(INTRO_IMAGE_SETTINGS_PATH), { recursive: true });
    fs.writeFileSync(INTRO_IMAGE_SETTINGS_PATH, JSON.stringify(s, null, 2), "utf-8");
  } catch (err) {
    logger.error({ err }, "intro_image_settings_write_failed");
  }
}

router.get("/settings/intro-image", (_req, res): void => {
  const s = readIntroImageSettings();
  // تحقق من وجود الملف
  const exts = [".jpg", ".jpeg", ".png", ".webp"];
  let fileExists = false;
  for (const ext of exts) {
    if (fs.existsSync(path.join(INTRO_IMAGE_PUBLIC_DIR, `intro-image${ext}`))) {
      fileExists = true;
      s.url = `/intro-image${ext}`;
      break;
    }
  }
  res.json({ ...s, fileExists });
});

router.post("/settings/intro-image", (req, res): void => {
  if (!checkAdmin(req, res)) return;
  const { enabled, duration } = req.body as Partial<IntroImageSettings>;
  const current = readIntroImageSettings();
  const next: IntroImageSettings = {
    enabled: typeof enabled === "boolean" ? enabled : current.enabled,
    url: current.url,
    duration: typeof duration === "number" && duration > 0 ? duration : current.duration,
  };
  writeIntroImageSettings(next);
  res.json({ ok: true, ...next });
});

router.post("/settings/intro-image/upload", (req, res): void => {
  if (!checkAdmin(req, res)) return;
  const contentType = req.headers["content-type"] ?? "image/jpeg";
  const ext = contentType.includes("png") ? ".png" : contentType.includes("webp") ? ".webp" : ".jpg";
  const destPath = path.join(INTRO_IMAGE_PUBLIC_DIR, `intro-image${ext}`);
  // حذف الملفات القديمة
  [".jpg", ".jpeg", ".png", ".webp"].forEach(e => {
    try { fs.unlinkSync(path.join(INTRO_IMAGE_PUBLIC_DIR, `intro-image${e}`)); } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== "ENOENT") logger.warn({ err, ext: e }, "settings: intro-image old-file cleanup failed");
    }
  });
  const chunks: Buffer[] = [];
  req.on("data", (chunk: Buffer) => chunks.push(chunk));
  req.on("end", () => {
    try {
      const buf = Buffer.concat(chunks);
      if (buf.length === 0) { res.status(400).json({ error: "Empty file" }); return; }
      fs.mkdirSync(INTRO_IMAGE_PUBLIC_DIR, { recursive: true });
      fs.writeFileSync(destPath, buf);
      const s = readIntroImageSettings();
      writeIntroImageSettings({ ...s, enabled: true, url: `/intro-image${ext}` });
      res.json({ ok: true, size: buf.length, url: `/intro-image${ext}` });
    } catch (e) {
      res.status(500).json({ error: "Write failed", detail: String(e) });
    }
  });
  req.on("error", () => res.status(500).json({ error: "Upload error" }));
});

router.delete("/settings/intro-image", (req, res): void => {
  if (!checkAdmin(req, res)) return;
  [".jpg", ".jpeg", ".png", ".webp"].forEach(ext => {
    try { fs.unlinkSync(path.join(INTRO_IMAGE_PUBLIC_DIR, `intro-image${ext}`)); } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== "ENOENT") logger.warn({ err, ext }, "settings: intro-image delete failed");
    }
  });
  writeIntroImageSettings({ enabled: false, url: "/intro-image.jpg", duration: 4 });
  res.json({ ok: true });
});

export default router;
