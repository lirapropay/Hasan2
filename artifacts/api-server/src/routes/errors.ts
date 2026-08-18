import { Router, type Request, type Response } from "express";
import { existsSync, readFileSync, writeFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import { verifyAdmin } from "./admin.js";
import { logger } from "../lib/logger.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ERRORS_FILE = join(__dirname, "../errors.json");

export interface LoggedErrorOccurrence {
  id: string;
  ts: string;
  message: string;
  stack?: string;
  context?: string;
}

export interface LoggedError {
  id: string;
  userId?: string;
  userName?: string;
  userEmail?: string;
  page?: string;
  url: string;
  message: string;
  stack?: string;
  meta?: unknown;
  status: "new" | "investigating" | "resolved";
  autoResolved?: boolean;
  resolvedAt?: string;
  createdAt: string;
  updatedAt: string;
  count: number;
  occurrences: LoggedErrorOccurrence[];
}

function readErrors(): LoggedError[] {
  try {
    if (!existsSync(ERRORS_FILE)) return [];
    return JSON.parse(readFileSync(ERRORS_FILE, "utf-8")) as LoggedError[];
  } catch (err) {
    logger.warn({ err }, "error_log_read_failed");
    return [];
  }
}

function saveErrors(errors: LoggedError[]): void {
  try {
    writeFileSync(ERRORS_FILE, JSON.stringify(errors, null, 2), "utf-8");
  } catch (err) {
    logger.error({ err }, "error_log_write_failed");
  }
}

const router = Router();

router.post("/errors", (req: Request, res: Response): void => {
  const { userId, userName, userEmail, page, url, message, stack, meta } = req.body as Partial<LoggedError>;
  if (!message || !url) {
    res.status(400).json({ error: "message and url required" });
    return;
  }

  const now = new Date().toISOString();
  const errors = readErrors();
  const signature = `${message}::${stack ?? ""}::${url}`;
  const existing = errors.find(err => `${err.message}::${err.stack ?? ""}::${err.url}` === signature);

  const occurrence: LoggedErrorOccurrence = {
    id: `o-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    ts: now,
    message,
    stack,
    context: page,
  };

  if (existing) {
    existing.count += 1;
    existing.updatedAt = now;
    existing.occurrences.unshift(occurrence);
    if (!existing.userId && userId) existing.userId = userId;
    if (!existing.userName && userName) existing.userName = userName;
    if (!existing.userEmail && userEmail) existing.userEmail = userEmail;
    if (!existing.page && page) existing.page = page;
    if (!existing.meta && meta) existing.meta = meta;
    saveErrors(errors);
    res.status(200).json({ success: true, errorId: existing.id });
    return;
  }

  const id = `err-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const errorEntry: LoggedError = {
    id,
    userId,
    userName,
    userEmail,
    page,
    url,
    message,
    stack,
    meta,
    status: "new",
    createdAt: now,
    updatedAt: now,
    count: 1,
    occurrences: [occurrence],
  };

  errors.unshift(errorEntry);
  saveErrors(errors.slice(0, 2000));
  res.status(201).json({ success: true, errorId: id });
});

// ── URL normalization helper ───────────────────────────────────────────────────
function normalizePath(p: string): string {
  try {
    const u = new URL(p, "http://x");
    return u.pathname.replace(/\/+$/, "") || "/";
  } catch {
    return p.replace(/\/+$/, "") || "/";
  }
}

function pathMatches(a: string | undefined, b: string | undefined): boolean {
  if (!a || !b) return false;
  return normalizePath(a) === normalizePath(b);
}

// ── POST /errors/page-ok — auto-resolve errors when page loads cleanly ────────
router.post("/errors/page-ok", (req: Request, res: Response): void => {
  const { url, page } = req.body as { url?: string; page?: string };
  if (!url && !page) { res.status(400).json({ error: "url or page required" }); return; }

  const now = new Date();
  const cutoff = new Date(now.getTime() - 60_000); // 60 seconds ago
  const errors = readErrors();
  let resolved = 0;

  for (const err of errors) {
    if (err.status === "resolved") continue;
    const matches = pathMatches(err.page, page) || pathMatches(err.page, url)
      || pathMatches(err.url, page) || pathMatches(err.url, url);
    if (!matches) continue;
    const lastOccurrence = err.occurrences[0];
    if (lastOccurrence && new Date(lastOccurrence.ts) > cutoff) continue;
    err.status = "resolved";
    err.autoResolved = true;
    err.resolvedAt = now.toISOString();
    err.updatedAt = now.toISOString();
    resolved++;
  }

  if (resolved > 0) saveErrors(errors);
  res.json({ success: true, resolved });
});

// ── Periodic auto-resolve ─────────────────────────────────────────────────────
// Called on server start and every 10 minutes.
// Marks "new"/"investigating" errors as resolved if they haven't occurred in 10+ min.
export function autoResolveStaleErrors(): void {
  const now = new Date();
  const cutoff = new Date(now.getTime() - 10 * 60_000); // 10 minutes ago
  const errors = readErrors();
  let resolved = 0;

  for (const err of errors) {
    if (err.status === "resolved") continue;
    const lastOccurrence = err.occurrences[0];
    // If there's no occurrence in the last 10 minutes → auto-resolve
    if (lastOccurrence && new Date(lastOccurrence.ts) > cutoff) continue;
    err.status = "resolved";
    err.autoResolved = true;
    err.resolvedAt = now.toISOString();
    err.updatedAt = now.toISOString();
    resolved++;
  }

  if (resolved > 0) saveErrors(errors);
}

router.get("/admin/errors", (req: Request, res: Response): void => {
  if (!verifyAdmin(req, res)) return;
  const errors = readErrors();
  const status = (req.query.status as string | undefined)?.toLowerCase();
  const filtered = status ? errors.filter(err => err.status === status) : errors;
  res.json(filtered.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()));
});

router.patch("/admin/errors/:id", (req: Request, res: Response): void => {
  if (!verifyAdmin(req, res)) return;
  const { status } = req.body as { status?: LoggedError["status"] };
  if (!status || !["new", "investigating", "resolved"].includes(status)) {
    res.status(400).json({ error: "invalid status" });
    return;
  }
  const errors = readErrors();
  const idx = errors.findIndex(err => err.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: "not_found" });
    return;
  }
  errors[idx].status = status;
  errors[idx].updatedAt = new Date().toISOString();
  saveErrors(errors);
  res.json({ success: true, error: errors[idx] });
});

router.delete("/admin/errors/:id", (req: Request, res: Response): void => {
  if (!verifyAdmin(req, res)) return;
  const errors = readErrors();
  const idx = errors.findIndex(err => err.id === req.params.id);
  if (idx === -1) { res.status(404).json({ error: "not_found" }); return; }
  errors.splice(idx, 1);
  saveErrors(errors);
  res.json({ success: true });
});

export default router;
