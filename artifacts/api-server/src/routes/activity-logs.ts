/**
 * Activity Logs — تتبع إجراءات الأدمن
 *
 * يُخزَّن في ملف JSON محلي (بما أنه Admin-only ولا يحتاج Supabase)
 * GET  /api/admin/activity-logs   — آخر N سجل
 * POST /api/admin/activity-logs   — تسجيل إجراء جديد
 */
import { Router } from "express";
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import { verifyAdmin } from "./admin.js";
import { logger } from "../lib/logger.js";

const router = Router();

const __dir = dirname(fileURLToPath(import.meta.url));
const DATA_DIR = join(__dir, "..", "..", "data");
const LOGS_FILE = join(DATA_DIR, "activity_logs.json");

export interface ActivityLogEntry {
  id: string;
  actionType: string;       // 'ban_user' | 'unban_user' | 'enable_vendor' | 'disable_vendor' | 'send_notification' | 'upload_video' | 'price_change' | 'delete_user' | 'restrict_user' | 'verify_user' | 'admin_export' | 'vendor_approve' | 'vendor_reject' | ...
  actionLabel: string;      // نص عربي مقروء
  targetId?: string;        // ID المستهدف (userId, vendorId, ...)
  targetLabel?: string;     // اسم المستهدف (الاسم الكامل مثلاً)
  details?: Record<string, unknown>;
  actor?: string;           // اسم الأدمن أو 'admin'
  createdAt: string;        // ISO string
}

function readLogs(): ActivityLogEntry[] {
  if (!existsSync(LOGS_FILE)) return [];
  try {
    return JSON.parse(readFileSync(LOGS_FILE, "utf-8")) as ActivityLogEntry[];
  } catch (err) {
    logger.warn({ err }, "activity_logs_read_failed");
    return [];
  }
}

function saveLogs(logs: ActivityLogEntry[]): void {
  if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true });
  writeFileSync(LOGS_FILE, JSON.stringify(logs, null, 2), "utf-8");
}

/** GET /api/admin/activity-logs?limit=50 */
router.get("/admin/activity-logs", (req, res): void => {
  if (!verifyAdmin(req, res)) return;
  const limit = Math.min(200, parseInt(String(req.query.limit ?? "60"), 10) || 60);
  try {
    const logs = readLogs();
    // أحدث السجلات أولاً
    res.json(logs.slice(0, limit));
  } catch (err) {
    req.log.error({ err }, "activity_logs_read_failed");
    res.status(500).json({ error: "Failed to read activity logs" });
  }
});

/** POST /api/admin/activity-logs — تسجيل إجراء جديد */
router.post("/admin/activity-logs", (req, res): void => {
  if (!verifyAdmin(req, res)) return;
  const { actionType, actionLabel, targetId, targetLabel, details, actor } = req.body as {
    actionType: string;
    actionLabel: string;
    targetId?: string;
    targetLabel?: string;
    details?: Record<string, unknown>;
    actor?: string;
  };
  if (!actionType || !actionLabel) {
    res.status(400).json({ error: "actionType و actionLabel مطلوبان" });
    return;
  }

  const entry: ActivityLogEntry = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    actionType,
    actionLabel,
    ...(targetId ? { targetId } : {}),
    ...(targetLabel ? { targetLabel } : {}),
    ...(details ? { details } : {}),
    actor: actor ?? "admin",
    createdAt: new Date().toISOString(),
  };

  try {
    const logs = readLogs();
    logs.unshift(entry); // أحدث أولاً
    // احتفظ بآخر 500 سجل فقط
    saveLogs(logs.slice(0, 500));
    res.json(entry);
  } catch (err) {
    req.log.error({ err, actionType }, "activity_log_save_failed");
    res.status(500).json({ error: "Failed to save activity log" });
  }
});

export default router;
